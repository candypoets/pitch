// CarouselAnimator - Simplified from nutscash for 2-pane navigation

import { goto } from '$app/navigation';
import { page } from '$app/stores';
import { get, writable } from 'svelte/store';

export interface FeedConfig {
	route: string;
	id: string;
	label?: string;
}

type ItemState = { transform: string; opacity: string; zIndex: string };

export class CarouselAnimator {
	private items: HTMLElement[] = [];
	private currentAnimations: (Animation | null)[] = [];
	private pendingTouchX = 0;
	private pendingTouchIsMobile = false;
	private lastProgressX = Number.NaN;
	private scrollerWidth: number;
	private currentStates: ItemState[] = [];
	private currentIndexValue = 0;

	// Default routes - 2 pane: explore, chat
	private activeRoutes: FeedConfig[] = [
		{ route: '/explore', id: 'explore', label: 'Explore' },
		{ route: '/chat', id: 'chat', label: 'Chat' }
	];

	// Public stores
	readonly currentIndex = writable<number>(0);
	readonly overviewMode = writable<boolean>(false);

	// Touch state
	private touchStartX = 0;
	private touchStartY = 0;
	private touchStartTime = 0;
	private isSwiping = false;
	private isHorizontalGesture = false;
	private virtualXPosition = 0;

	// Mobile visibility management
	private visibleIndices: Set<number> = new Set();
	private isAnimating = false;
	private isReady = false;
	private hasSynced = false;

	constructor(scrollerWidth: number = 1080) {
		this.scrollerWidth = scrollerWidth;
		this.currentIndexValue = 0;
		this.currentIndex.set(0);
	}

	// === PUBLIC NAVIGATION API ===

	navigateTo(index: number, duration: number = 400, isMobile: boolean = false) {
		if (index < 0 || index >= this.activeRoutes.length) return;
		if (index === this.currentIndexValue) return;

		const targetX = index * this.scrollerWidth;
		this.animateToPosition(targetX, duration, isMobile, index);
		goto(this.activeRoutes[index].route);
		this.setCurrentIndex(index);
	}

	navigateLeft(duration: number = 400, isMobile: boolean = false) {
		const current = this.currentIndexValue;
		if (current > 0) {
			this.navigateTo(current - 1, duration, isMobile);
		}
	}

	navigateRight(duration: number = 400, isMobile: boolean = false) {
		const current = this.currentIndexValue;
		if (current < this.activeRoutes.length - 1) {
			this.navigateTo(current + 1, duration, isMobile);
		}
	}

	syncToUrl(pathname: string, duration: number = 400, isMobile: boolean = false) {
		if (get(this.overviewMode)) return;

		const index = this.activeRoutes.findIndex((r) => pathname.startsWith(r.route));
		if (index < 0) return;

		const current = this.currentIndexValue;
		if (index !== current) {
			const targetX = index * this.scrollerWidth;
			this.animateToPosition(targetX, duration, isMobile, index);
			this.setCurrentIndex(index);
		}

		this.hasSynced = true;
	}

	// === SETUP ===

	setItems(items: HTMLElement[]) {
		this.items = items;
		const currentIdx = this.readCurrentIndexFromUrl();
		this.setCurrentIndex(currentIdx);
		this.virtualXPosition = currentIdx * this.scrollerWidth;
		this.hasSynced = false;
		this.visibleIndices = new Set(items.map((_, i) => i));

		for (let index = 0; index < this.items.length; index++) {
			const item = this.items[index];
			item.style.willChange = 'transform, opacity';
			item.style.backfaceVisibility = 'hidden';
			item.style.contain = 'paint';
			item.style.display = '';
			item.style.transition = '';
			item.style.zIndex = index === currentIdx ? '10' : '0';
		}

		this.cancelAllAnimations();
		this.currentAnimations = new Array(items.length).fill(null);

		const baseX = currentIdx * this.scrollerWidth;
		this.currentStates = new Array(items.length).fill(null).map((_, index) => {
			const ratio = this.getTransformRatio(index, baseX);
			const transform = this.getTransformForItem(index, ratio, false, currentIdx);
			return {
				transform,
				opacity: ratio.toString(),
				zIndex: index === currentIdx ? '10' : '0'
			};
		});

		this.isReady = true;
	}

	updateScrollerWidth(width: number) {
		this.scrollerWidth = width;
	}

	getActiveRoutes(): FeedConfig[] {
		return [...this.activeRoutes];
	}

	// === TOUCH HANDLING ===

	handleTouchStart(e: TouchEvent) {
		if (get(this.overviewMode)) return;
		this.setCurrentIndex(this.readCurrentIndexFromUrl());
		this.touchStartX = e.touches[0].clientX;
		this.touchStartY = e.touches[0].clientY;
		this.touchStartTime = Date.now();
		this.isSwiping = false;
		this.isHorizontalGesture = false;
		this.cancelAllAnimations();
		this.virtualXPosition = this.currentIndexValue * this.scrollerWidth;
	}

	handleTouchMove(e: TouchEvent, isMobile: boolean = false) {
		if (!this.items.length || get(this.overviewMode)) return;

		const touchCurrentX = e.touches[0].clientX;
		const touchCurrentY = e.touches[0].clientY;
		const deltaX = touchCurrentX - this.touchStartX;
		const deltaY = touchCurrentY - this.touchStartY;

		if (!this.isHorizontalGesture && !this.isSwiping) {
			const absDeltaX = Math.abs(deltaX);
			const absDeltaY = Math.abs(deltaY);

			if (absDeltaX > 10 || absDeltaY > 10) {
				this.isHorizontalGesture = absDeltaX > absDeltaY;
				if (!this.isHorizontalGesture) return;
			} else {
				return;
			}
		}

		if (this.isHorizontalGesture && Math.abs(deltaX) > 5) {
			this.isSwiping = true;
			e.preventDefault();
			e.stopPropagation();

			const currentIdx = this.currentIndexValue;
			const constrainedDeltaX = this.constrainDeltaX(deltaX, currentIdx);
			this.virtualXPosition = currentIdx * this.scrollerWidth - constrainedDeltaX;
			this.trackTouchPosition(this.virtualXPosition, isMobile);
		}
	}

	handleTouchEnd(e: TouchEvent, isMobile: boolean = false) {
		if (!this.items.length || get(this.overviewMode)) return;

		if (this.isHorizontalGesture) {
			const touchEndX = e.changedTouches[0].clientX;
			const deltaX = touchEndX - this.touchStartX;
			const elapsed = Math.max(1, Date.now() - this.touchStartTime);
			const velocity = Math.abs(deltaX) / elapsed;

			const currentIdx = this.currentIndexValue;
			const constrainedDeltaX = this.constrainDeltaX(deltaX, currentIdx);
			this.virtualXPosition = currentIdx * this.scrollerWidth - constrainedDeltaX;
			this.trackTouchPosition(this.virtualXPosition, isMobile);

			let targetIndex = currentIdx;
			const threshold = this.scrollerWidth / 3;
			const velocityThreshold = 0.5;

			if (this.isSwiping && (Math.abs(deltaX) > threshold || velocity > velocityThreshold)) {
				if (deltaX > 0 && currentIdx > 0) {
					targetIndex = currentIdx - 1;
				} else if (deltaX < 0 && currentIdx < this.activeRoutes.length - 1) {
					targetIndex = currentIdx + 1;
				}
			}

			const targetX = targetIndex * this.scrollerWidth;
			this.animateToPosition(targetX, 250, isMobile, targetIndex);

			if (targetIndex !== currentIdx) {
				goto(this.activeRoutes[targetIndex].route);
				this.setCurrentIndex(targetIndex);
			}
		}

		this.isSwiping = false;
		this.isHorizontalGesture = false;
	}

	// === PRIVATE METHODS ===

	private clampIndex(index: number): number {
		if (this.activeRoutes.length === 0) return 0;
		return Math.max(0, Math.min(this.activeRoutes.length - 1, index));
	}

	private setCurrentIndex(index: number) {
		const next = this.clampIndex(index);
		this.currentIndexValue = next;
		this.currentIndex.set(next);
	}

	private readCurrentIndexFromUrl(): number {
		if (typeof window === 'undefined') return 0;
		const currentPage = get(page) as { url?: URL } | undefined;
		const pathname = currentPage?.url?.pathname;
		if (!pathname) return this.currentIndexValue;
		const index = this.activeRoutes.findIndex((r) => pathname.startsWith(r.route));
		return this.clampIndex(index < 0 ? 0 : index);
	}

	private constrainDeltaX(deltaX: number, currentIdx: number): number {
		let constrainedDeltaX = deltaX;
		const maxDeltaX = currentIdx * this.scrollerWidth;
		const minDeltaX = -(this.activeRoutes.length - 1 - currentIdx) * this.scrollerWidth;

		if (deltaX > maxDeltaX) {
			constrainedDeltaX = maxDeltaX + (deltaX - maxDeltaX) * 0.3;
		} else if (deltaX < minDeltaX) {
			constrainedDeltaX = minDeltaX + (deltaX - minDeltaX) * 0.3;
		}

		return constrainedDeltaX;
	}

	private getTransformRatio(index: number, x: number) {
		const targetPoint = index * this.scrollerWidth;
		const distanceInWidths = Math.abs(x - targetPoint) / this.scrollerWidth;
		return 1 / (distanceInWidths + 1);
	}

	private getTransformForItem(
		index: number,
		ratio: number,
		isMobile: boolean,
		currentIndex: number = this.currentIndexValue
	) {
		if (isMobile) {
			return `translate3d(${(index - currentIndex) * this.scrollerWidth}px, 0, 0)`;
		}

		const direction = index - currentIndex;
		return `translate3d(${direction * this.scrollerWidth * 0.5}px, 0, ${ratio * 10}px) rotateY(${(1 - ratio) * direction * 30}deg) scale(${ratio})`;
	}

	private trackTouchPosition(virtualXPosition: number, isMobile: boolean = false) {
		this.pendingTouchX = virtualXPosition;
		this.pendingTouchIsMobile = isMobile;
		this.applyTouchPosition(virtualXPosition, isMobile);
	}

	private applyTouchPosition(virtualXPosition: number, isMobile: boolean = false) {
		if (!this.items.length) return;

		const nearestIndex = Math.round(virtualXPosition / this.scrollerWidth);

		for (let index = 0; index < this.items.length; index++) {
			const item = this.items[index];
			if (!item) continue;

			const transform = this.getTransformForTouchPosition(index, virtualXPosition, isMobile);
			const ratio = this.getTransformRatio(index, virtualXPosition);
			const opacity = isMobile ? '1' : ratio.toString();
			const zIndex = index === nearestIndex ? '10' : '0';

			item.style.zIndex = zIndex;
			item.style.transform = transform;
			item.style.opacity = opacity;

			this.currentStates[index] = { transform, opacity, zIndex };
		}
	}

	private getTransformForTouchPosition(index: number, virtualXPosition: number, isMobile: boolean) {
		if (isMobile) {
			const itemBasePosition = index * this.scrollerWidth;
			const translateX = itemBasePosition - virtualXPosition;
			return `translate3d(${translateX}px, 0, 0)`;
		}

		const ratio = this.getTransformRatio(index, virtualXPosition);
		const currentVirtualIndex = virtualXPosition / this.scrollerWidth;
		const direction = index - currentVirtualIndex;
		return `translate3d(${direction * this.scrollerWidth * 0.5}px, 0, ${ratio * 10}px) rotateY(${(1 - ratio) * direction * 30}deg) scale(${ratio})`;
	}

	private animateToPosition(
		virtualXPosition: number,
		duration = 400,
		isMobile: boolean = false,
		targetIndex?: number
	) {
		if (!this.isReady) return;

		const destIndex = this.clampIndex(targetIndex ?? this.currentIndexValue);
		const immediate = duration <= 0;

		let pending = 0;
		this.isAnimating = false;

		for (let index = 0; index < this.items.length; index++) {
			const item = this.items[index];
			if (!item) continue;

			const ratio = this.getTransformRatio(index, virtualXPosition);
			const targetZ = index === destIndex ? '10' : '0';
			const targetTransform = this.getTransformForItem(index, ratio, isMobile, destIndex);
			const targetOpacity = isMobile ? '1' : ratio.toString();

			if (this.currentAnimations[index]) {
				this.stopAnimationAtCurrent(index);
			}

			const currentState = this.currentStates[index] ?? {
				transform: targetTransform,
				opacity: '1',
				zIndex: '0'
			};
			const currentTransform = currentState.transform || targetTransform;
			const currentOpacity = currentState.opacity || '1';

			const needsAnimation =
				currentTransform !== targetTransform ||
				currentOpacity !== targetOpacity ||
				currentState.zIndex !== targetZ;

			if (!needsAnimation || immediate) {
				item.style.transform = targetTransform;
				item.style.opacity = targetOpacity;
				item.style.zIndex = targetZ;
				this.currentStates[index] = {
					transform: targetTransform,
					opacity: targetOpacity,
					zIndex: targetZ
				};
				this.currentAnimations[index] = null;
				continue;
			}

			pending++;
			const anim = item.animate(
				[
					{ transform: currentTransform === 'none' ? targetTransform : currentTransform, opacity: currentOpacity },
					{ transform: targetTransform, opacity: targetOpacity }
				],
				{
					duration,
					easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
					fill: 'forwards'
				}
			);

			item.style.zIndex = targetZ;
			this.currentAnimations[index] = anim;
			anim.addEventListener(
				'finish',
				() => {
					try {
						anim.commitStyles();
					} catch {
						// ignore
					}
					anim.cancel();

					item.style.transform = targetTransform;
					item.style.opacity = targetOpacity;
					item.style.zIndex = targetZ;

					this.currentStates[index] = {
						transform: targetTransform,
						opacity: targetOpacity,
						zIndex: targetZ
					};
					this.currentAnimations[index] = null;
					pending--;
					if (pending === 0) {
						this.isAnimating = false;
					}
				},
				{ once: true }
			);
		}

		if (pending > 0) {
			this.isAnimating = true;
		}
	}

	private stopAnimationAtCurrent(index: number) {
		const animation = this.currentAnimations[index];
		if (!animation) return;

		const item = this.items[index];
		if (!item) {
			animation.cancel();
			this.currentAnimations[index] = null;
			return;
		}

		try {
			animation.commitStyles();
		} catch {
			// ignore
		}
		animation.cancel();

		const prev = this.currentStates[index] ?? { transform: '', opacity: '1', zIndex: item.style.zIndex || '0' };
		const nextState: ItemState = {
			transform: item.style.transform || prev.transform,
			opacity: item.style.opacity || prev.opacity,
			zIndex: item.style.zIndex || prev.zIndex || '0'
		};

		item.style.transform = nextState.transform;
		item.style.opacity = nextState.opacity;
		item.style.zIndex = nextState.zIndex;
		this.currentStates[index] = nextState;
		this.currentAnimations[index] = null;
	}

	cancelAllAnimations() {
		for (let i = 0; i < this.currentAnimations.length; i++) {
			if (this.currentAnimations[i]) {
				this.stopAnimationAtCurrent(i);
			}
		}
		this.currentAnimations = new Array(this.items.length).fill(null);
	}

	static getTransformRatio(index: number, currentIndex: number): number {
		const distance = Math.abs(index - currentIndex);
		return 1 / (distance + 1);
	}
}
