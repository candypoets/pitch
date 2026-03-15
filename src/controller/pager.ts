// Pager Controller - Manages PagerAnimator instances for sub-page navigation

import { derived, writable, type Readable } from 'svelte/store';
import { page } from '$app/stores';
import { PagerAnimator } from './PagerAnimator';

// Store for the pager animators keyset
export const pagerAnimators = writable<Record<string, PagerAnimator>>({});

// Default animation configuration
const DEFAULT_ANIMATION_CONFIG = {
	duration: 0.2,
	in: {
		sub: [
			{ transform: 'translateX(100%)', opacity: 0.5 },
			{ transform: 'translateX(0%)', opacity: 1 }
		],
		modal: [
			{ transform: 'translateY(100%)', opacity: 0.5 },
			{ transform: 'translateY(0%)', opacity: 1 }
		]
	},
	out: {
		sub: [
			{ transform: 'translateX(0%)', opacity: 1 },
			{ transform: 'translateX(100%)', opacity: 0.3 }
		],
		modal: [
			{ transform: 'translateY(0%)', opacity: 1 },
			{ transform: 'translateY(100%)', opacity: 0.5 }
		]
	}
};

/**
 * Derived store that selects the correct PagerAnimator instance based on the current URL path
 */
export const pagerAnimator: Readable<PagerAnimator | null> = derived(
	[page, pagerAnimators],
	([$page, $pagerAnimators]) => {
		const basePath = getBasePath($page.url.pathname);
		return $pagerAnimators[basePath] || null;
	}
);

/**
 * Set up pager animators for different routes
 */
export function setupPagerAnimators(
	viewport: { vw: number; vh: number },
	goBackRouter: () => void,
	goToRootRouter?: () => void
) {
	const animators = {
		explore: new PagerAnimator(viewport, goBackRouter, goToRootRouter, DEFAULT_ANIMATION_CONFIG),
		chat: new PagerAnimator(viewport, goBackRouter, goToRootRouter, DEFAULT_ANIMATION_CONFIG)
	};

	pagerAnimators.set(animators);
}

/**
 * Update viewport for all pager animators
 */
export function updatePagerAnimatorsViewport(viewport: { vw: number; vh: number }) {
	pagerAnimators.update((animators) => {
		Object.values(animators).forEach((animator) => {
			animator.updateViewport(viewport);
		});
		return animators;
	});
}

/**
 * Extract base path from a full pathname
 */
function getBasePath(pathname: string): string {
	const segments = pathname.split('/').filter(Boolean);
	return segments[0] || 'explore';
}

/**
 * Get the current pager animator based on the current page
 */
export function getCurrentPagerAnimator(): PagerAnimator | null {
	let currentAnimator: PagerAnimator | null = null;
	const unsubscribe = pagerAnimator.subscribe((value) => {
		currentAnimator = value;
	});
	unsubscribe();
	return currentAnimator;
}
