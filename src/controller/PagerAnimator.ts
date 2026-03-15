// PagerAnimator - Handles animations for stacked sub-pages and modals
// Uses native Web Animations API

interface AnimationOptions {
	duration: number;
	in?: {
		[kind: string]: unknown;
	};
	out?: {
		[kind: string]: unknown;
	};
}

export class PagerAnimator {
	private main: HTMLElement | null = null;
	private stack: HTMLElement[] = [];
	private elementKinds = new WeakMap<HTMLElement, string>();
	private elementStates = new WeakMap<
		HTMLElement,
		{ x: number; y: number; scale: number; opacity: number }
	>();
	private elementSizes = new WeakMap<HTMLElement, { width: number; height: number }>();

	private viewport: { vw: number; vh: number } = { vw: 0, vh: 0 };
	private goBackRouter: () => void;
	private goToRootRouter?: () => void;
	private options: AnimationOptions = { duration: 0.3 };

	private isMobileMode = false;
	private visibleStackIndices: Set<number> = new Set();
	private showMain = true;

	private rafId: number | null = null;
	private pendingDeltaX = 0;
	private pendingDeltaY = 0;
	private readonly depthBuffer: { subDepth: number; modalDepth: number } = {
		subDepth: 0,
		modalDepth: 0
	};

	constructor(
		viewport: { vw: number; vh: number },
		goBackRouter: () => void,
		goToRootRouter?: () => void,
		options?: AnimationOptions
	) {
		this.viewport = viewport;
		this.goBackRouter = goBackRouter;
		this.goToRootRouter = goToRootRouter;
		if (options) {
			this.options = options;
		}
		this.isMobileMode = this.detectMobile();
	}

	public setMobileMode(isMobile?: boolean) {
		this.isMobileMode = isMobile ?? this.detectMobile();
		this.applyCombinedVisibility();
	}

	private detectMobile(): boolean {
		if (typeof window === 'undefined') return false;
		try {
			if (window.matchMedia('(pointer: coarse)').matches) return true;
			if (window.matchMedia('(max-width: 768px)').matches) return true;
		} catch {
			// ignore
		}
		const ua = navigator.userAgent || '';
		return /Mobi|Android|iPhone|iPad|iPod|Phone/i.test(ua);
	}

	private computeCombinedVisibility(): { showMain: boolean; visibleStack: Set<number> } {
		const total = 1 + this.stack.length;
		if (!this.isMobileMode) {
			return {
				showMain: true,
				visibleStack: new Set(this.stack.map((_, i) => i))
			};
		}
		const start = Math.max(0, total - 2);
		const showMain = start === 0;
		const visibleStack = new Set<number>();
		for (let combinedIdx = start; combinedIdx < total; combinedIdx++) {
			if (combinedIdx === 0) continue;
			const stackIdx = combinedIdx - 1;
			if (stackIdx >= 0) visibleStack.add(stackIdx);
		}
		return { showMain, visibleStack };
	}

	private applyCombinedVisibility() {
		const { showMain, visibleStack } = this.computeCombinedVisibility();
		this.showMain = showMain;
		this.visibleStackIndices = visibleStack;

		if (this.main) {
			this.main.style.display = this.showMain ? '' : 'none';
		}

		this.stack.forEach((el, idx) => {
			if (this.visibleStackIndices.has(idx)) {
				if (el.style.display === 'none') el.style.display = '';
			} else {
				el.style.display = 'none';
			}
		});
	}

	private showAll() {
		if (this.main) this.main.style.display = '';
		this.stack.forEach((el) => {
			el.style.display = '';
		});
		this.showMain = true;
		this.visibleStackIndices = new Set(this.stack.map((_, i) => i));
	}

	setMainContent(element: HTMLElement) {
		this.main = element;
		this.main.style.willChange = 'transform, opacity';
		this.main.style.backfaceVisibility = 'hidden';
		this.main.style.contain = 'paint';
		this.setElementState(this.main, 0, 0, 1, 1);
		this.captureElementSize(this.main);
		this.applyCombinedVisibility();
	}

	updateViewport(viewport: { vw: number; vh: number }) {
		this.viewport = viewport;
		if (this.main) this.captureElementSize(this.main);
		for (const element of this.stack) {
			this.captureElementSize(element);
		}
	}

	goBack = () => {
		if (this.stack.length > 0) {
			const lastElement = this.stack[this.stack.length - 1];
			if (lastElement) {
				this.unregisterElement(lastElement);
			}
		}
	};

	getSwipeProgress(deltaX: number, deltaY: number = 0) {
		if (deltaX > 0) {
			return Math.max(0, Math.min(1, deltaX / (this.viewport.vw * 100)));
		} else if (deltaY > 0) {
			return Math.max(0, Math.min(1, deltaY / (this.viewport.vh * 50)));
		}
		return 0;
	}

	private getElementKind(element: HTMLElement): string {
		const cached = this.elementKinds.get(element);
		if (cached) return cached;
		const kind = element.getAttribute('data-kind') || 'default';
		this.elementKinds.set(element, kind);
		return kind;
	}

	animateIn(element: HTMLElement): Promise<void> {
		element.style.display = '';
		const kind = this.getElementKind(element);
		const inAnimations = this.options.in?.[kind];

		if (inAnimations) {
			const animation = element.animate(inAnimations as unknown as Keyframe[], {
				duration: this.options.duration * 1000,
				easing: 'ease-out',
				fill: 'forwards'
			});
			return new Promise((resolve) => {
				animation.addEventListener('finish', () => resolve(), { once: true });
			});
		} else {
			const animation = element.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: this.options.duration * 1000,
				easing: 'ease-out',
				fill: 'forwards'
			});
			return new Promise((resolve) => {
				animation.addEventListener('finish', () => resolve(), { once: true });
			});
		}
	}

	private setElementState(
		element: HTMLElement,
		x: number,
		y: number,
		scale: number,
		opacity: number
	) {
		this.elementStates.set(element, { x, y, scale, opacity });
	}

	private getElementState(element: HTMLElement): { x: number; y: number; scale: number; opacity: number } {
		return this.elementStates.get(element) ?? { x: 0, y: 0, scale: 1, opacity: 1 };
	}

	private captureElementSize(element: HTMLElement) {
		const rect = element.getBoundingClientRect();
		this.elementSizes.set(element, {
			width: rect.width || this.viewport.vw * 100,
			height: rect.height || this.viewport.vh * 100
		});
	}

	private getElementSize(element: HTMLElement): { width: number; height: number } {
		return this.elementSizes.get(element) ?? {
			width: this.viewport.vw * 100,
			height: this.viewport.vh * 100
		};
	}

	animateOut(element: HTMLElement, fromCurrentPosition: boolean = false): Promise<void> {
		const kind = this.getElementKind(element);
		const outAnimations = this.options.out?.[kind];

		if (outAnimations) {
			const animation = element.animate(outAnimations as unknown as Keyframe[], {
				duration: this.options.duration * 1000,
				easing: 'ease-in',
				fill: 'forwards'
			});
			return new Promise((resolve) => {
				animation.addEventListener('finish', () => {
					this.goBackRouter();
					resolve();
				}, { once: true });
			});
		} else {
			const currentOpacity = fromCurrentPosition ? this.getElementState(element).opacity : 1;
			const animation = element.animate(
				[{ opacity: currentOpacity }, { opacity: 0 }],
				{ duration: this.options.duration * 1000, easing: 'ease-in', fill: 'forwards' }
			);
			return new Promise((resolve) => {
				animation.addEventListener('finish', () => {
					this.goBackRouter();
					resolve();
				}, { once: true });
			});
		}
	}

	registerElement(element: HTMLElement) {
		element.style.willChange = 'transform, opacity';
		element.style.backfaceVisibility = 'hidden';
		element.style.contain = 'paint';
		this.elementKinds.set(element, element.getAttribute('data-kind') || 'default');
		this.setElementState(element, 0, 0, 1, 1);
		this.captureElementSize(element);

		this.stack.push(element);
		this.applyCombinedVisibility();

		const depths = this.updateAllSubElements(0, 0, 'in');
		this.updateMainContent(0, 0, false, depths);
	}

	unregisterElement(element: HTMLElement, fromCurrentPosition: boolean = false) {
		const lastElement = this.stack.pop();
		if (lastElement) {
			this.animateOut(lastElement, fromCurrentPosition);
		}
		this.applyCombinedVisibility();
		const depths = this.updateAllSubElements(0, 0);
		this.updateMainContent(0, 0, false, depths);
	}

	unregisterAll() {
		const elementsToRemove = [...this.stack];
		this.stack = [];

		for (const element of elementsToRemove) {
			const kind = this.getElementKind(element);
			const outAnimations = this.options.out?.[kind];

			if (outAnimations) {
				element.animate(outAnimations as unknown as Keyframe[], {
					duration: this.options.duration * 1000,
					easing: 'ease-in',
					fill: 'forwards'
				});
			} else {
				element.animate([{ opacity: 1 }, { opacity: 0 }], {
					duration: this.options.duration * 1000,
					easing: 'ease-in',
					fill: 'forwards'
				});
			}
		}

		if (this.goToRootRouter) {
			this.goToRootRouter();
		} else {
			for (let i = 0; i < elementsToRemove.length; i++) {
				this.goBackRouter();
			}
		}

		this.applyCombinedVisibility();
		const depths = this.updateAllSubElements(0, 0);
		this.updateMainContent(0, 0, false, depths);
	}

	subDepth(): number {
		return this.countVisibleDepths().subDepth;
	}

	modalDepth(): number {
		return this.countVisibleDepths().modalDepth;
	}

	private countVisibleDepths(): { subDepth: number; modalDepth: number } {
		let subDepth = 0;
		let modalDepth = 0;
		for (let i = this.stack.length - 1; i >= 0; i--) {
			if (this.isMobileMode && !this.visibleStackIndices.has(i)) continue;
			const element = this.stack[i];
			if (!element) continue;
			this.getElementKind(element) === 'sub' ? subDepth++ : modalDepth++;
		}
		return { subDepth, modalDepth };
	}

	private updateMainContent(
		deltaX: number = 0,
		deltaY: number = 0,
		immediate: boolean = false,
		depths?: { subDepth: number; modalDepth: number }
	) {
		if (!this.main) return;
		if (this.isMobileMode && !this.showMain) return;

		const { subDepth, modalDepth } = depths ?? this.countVisibleDepths();
		const subTweened = subDepth > 0 ? 1 : 0;
		const swipeProgressX = deltaX > 0 ? this.getSwipeProgress(deltaX, 0) : 0;
		const swipeProgressY = deltaY > 0 ? this.getSwipeProgress(0, deltaY) : 0;

		const translateX = -(subTweened - swipeProgressX) * (this.viewport.vw * 20 + subDepth * 30);
		const translateY = (modalDepth - swipeProgressY) * 30;
		const scale = this.isMobileMode ? 1 : (200 - (modalDepth - swipeProgressY) * 30) / 200;
		const rotateY = this.isMobileMode ? 0 : (subTweened - swipeProgressX) * -20;

		if (immediate) {
			this.setElementState(this.main, translateX, translateY, scale, 1);
			this.main.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale}) rotateY(${rotateY}deg)`;
			return;
		}

		this.main.animate(
			[
				{ transform: this.main.style.transform },
				{ transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale}) rotateY(${rotateY}deg)` }
			],
			{ duration: (this.isMobileMode ? 0.2 : this.options.duration) * 1000, easing: 'ease-out', fill: 'forwards' }
		);
	}

	private updateAllSubElements(
		deltaX: number = 0,
		deltaY: number = 0,
		animateKind?: 'in' | 'out',
		immediate: boolean = false
	): { subDepth: number; modalDepth: number } {
		if (!immediate) {
			this.applyCombinedVisibility();
		}

		this.depthBuffer.subDepth = 0;
		this.depthBuffer.modalDepth = 0;
		const swipeProgress = this.getSwipeProgress(deltaX, deltaY);
		for (let i = this.stack.length - 1; i >= 0; i--) {
			const element = this.stack[i];
			if (!element) continue;

			if (this.isMobileMode && !this.visibleStackIndices.has(i)) {
				if (!immediate) element.style.display = 'none';
				continue;
			} else if (!immediate) {
				element.style.display = '';
			}

			const effectiveSubDepth = this.depthBuffer.subDepth - swipeProgress;
			const effectiveModalDepth = this.depthBuffer.modalDepth - swipeProgress;

			if (animateKind && this.depthBuffer.subDepth === 0 && this.depthBuffer.modalDepth === 0) {
				animateKind == 'in' ? this.animateIn(element) : this.animateOut(element);
			} else {
				this.updateSubElement(
					element,
					this.depthBuffer.subDepth == 0 ? this.depthBuffer.subDepth : effectiveSubDepth,
					this.depthBuffer.modalDepth == 0 ? this.depthBuffer.modalDepth : effectiveModalDepth,
					deltaX,
					deltaY,
					immediate
				);
			}
			this.getElementKind(element) === 'sub'
				? this.depthBuffer.subDepth++
				: this.depthBuffer.modalDepth++;
		}
		return this.depthBuffer;
	}

	private updateSubElement(
		element: HTMLElement,
		effectiveSubDepth: number,
		effectiveModalDepth: number,
		deltaX: number = 0,
		deltaY: number = 0,
		immediate: boolean = false
	) {
		const isModal = this.getElementKind(element) === 'modal';
		const translateX = -effectiveSubDepth * 30 + (effectiveSubDepth == 0 ? deltaX : 0);
		const translateY =
			-effectiveModalDepth * 30 + (effectiveModalDepth == 0 && isModal ? deltaY : 0);
		const scale = this.isMobileMode
			? 1
			: Math.max(0.85, 1 - effectiveSubDepth * 0.05) *
				Math.max(0.85, 1 - effectiveModalDepth * 0.05);
		const opacity = Math.max(0.3, 1 - effectiveSubDepth * 0.3);

		if (immediate) {
			this.setElementState(element, translateX, translateY, scale, opacity);
			element.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
			element.style.opacity = `${opacity}`;
			return;
		}

		element.animate(
			[
				{ transform: element.style.transform, opacity: parseFloat(element.style.opacity || '1') },
				{ transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`, opacity }
			],
			{ duration: (this.isMobileMode ? 0.2 : this.options.duration) * 1000, easing: 'ease-out', fill: 'forwards' }
		);
	}

	trackSwipeDismiss(deltaX: number, deltaY: number = 0) {
		if (this.stack.length === 0) {
			this.pendingDeltaX = 0;
			this.pendingDeltaY = 0;
			return;
		}

		this.pendingDeltaX = Math.max(0, deltaX);
		this.pendingDeltaY = Math.max(0, deltaY);

		if (this.rafId !== null) return;
		this.rafId = requestAnimationFrame(() => {
			const depths = this.updateAllSubElements(this.pendingDeltaX, this.pendingDeltaY, undefined, true);
			this.updateMainContent(this.pendingDeltaX, this.pendingDeltaY, true, depths);
			this.rafId = null;
		});
	}

	completeSwipeDismiss() {
		if (this.rafId) {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}

		const depths = this.updateAllSubElements(this.pendingDeltaX, this.pendingDeltaY, undefined, true);
		this.updateMainContent(this.pendingDeltaX, this.pendingDeltaY, true, depths);

		const topElement = this.stack[this.stack.length - 1];
		if (!topElement) {
			this.pendingDeltaX = 0;
			this.pendingDeltaY = 0;
			return;
		}
		this.unregisterElement(topElement, true);
		this.pendingDeltaX = 0;
		this.pendingDeltaY = 0;
	}

	async cancelSwipeDismiss(): Promise<void> {
		if (this.rafId) {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}

		const depths = this.updateAllSubElements(this.pendingDeltaX, this.pendingDeltaY, undefined, true);
		this.updateMainContent(this.pendingDeltaX, this.pendingDeltaY, true, depths);
		this.pendingDeltaX = 0;
		this.pendingDeltaY = 0;

		this.updateAllSubElements(0, 0);
		this.updateMainContent(0, 0);
	}

	destroy() {
		if (this.rafId) {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
		this.pendingDeltaX = 0;
		this.pendingDeltaY = 0;
		this.showAll();
		this.stack = [];
		this.elementKinds = new WeakMap<HTMLElement, string>();
		this.elementStates = new WeakMap<HTMLElement, { x: number; y: number; scale: number; opacity: number }>();
		this.elementSizes = new WeakMap<HTMLElement, { width: number; height: number }>();
		this.depthBuffer.subDepth = 0;
		this.depthBuffer.modalDepth = 0;
	}
}
