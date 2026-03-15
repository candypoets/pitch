<script lang="ts">
	// Stacked sub-pages for explore
	// Routes like /explore/match/:id, /explore/player/:npub, /explore/club/:naddr
	import { page } from '$app/stores';
	import { getContext, onMount } from 'svelte';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import { goBack } from '../modal';

	// Import stacked page components
	import PlayerProfile from '../player/player_profile.svelte';
	import EditProfile from '../../modals/edit_profile.svelte';

	$: path = $page.params.path || '';
	$: pathParts = path.split('/').filter(Boolean);
	$: firstPart = pathParts[0] || '';
	$: secondPart = pathParts[1] || '';

	let pagerAnimator: PagerAnimator | undefined = getContext('animator');
	let element: HTMLElement;

	// Touch gesture variables
	let touchStartX = 0;
	let touchStartY = 0;
	let touchStartTime = 0;
	let isSwiping = false;
	let isHorizontalGesture = false;

	onMount(() => {
		if (pagerAnimator && element) {
			pagerAnimator.registerElement(element);
		}
	});

	function handleTouchStart(e: TouchEvent) {
		touchStartX = e.touches[0].clientX;
		touchStartY = e.touches[0].clientY;
		touchStartTime = Date.now();
		isSwiping = false;
		isHorizontalGesture = false;
	}

	function handleTouchMove(e: TouchEvent) {
		if (!element || !pagerAnimator) return;

		const touchCurrentX = e.touches[0].clientX;
		const touchCurrentY = e.touches[0].clientY;
		const deltaX = touchCurrentX - touchStartX;
		const deltaY = touchCurrentY - touchStartY;

		const absDeltaX = Math.abs(deltaX);
		const absDeltaY = Math.abs(deltaY);

		if (!isHorizontalGesture && !isSwiping) {
			if (absDeltaX > 5 || absDeltaY > 5) {
				const isMoreHorizontal = absDeltaX > absDeltaY;
				const isRightSwipe = deltaX > 0;
				isHorizontalGesture = isMoreHorizontal && isRightSwipe;

				if (!isHorizontalGesture) return;
			} else {
				return;
			}
		}

		if (isHorizontalGesture && deltaX > 2) {
			isSwiping = true;
			e.preventDefault();
			e.stopPropagation();
			pagerAnimator.trackSwipeDismiss(deltaX);
		}
	}

	function handleTouchEnd(e: TouchEvent) {
		if (!element || !pagerAnimator) return;

		const touchEndX = e.changedTouches[0].clientX;

		if (isHorizontalGesture) {
			const finalDeltaX = Math.max(0, touchEndX - touchStartX);
			pagerAnimator.trackSwipeDismiss(finalDeltaX, 0);
			const touchEndTime = Date.now();
			const deltaX = touchEndX - touchStartX;
			const deltaTime = touchEndTime - touchStartTime;
			const containerWidth = element.offsetWidth;
			const velocity = deltaX / deltaTime;

			const distanceThreshold = deltaX > containerWidth / 3;
			const velocityThreshold = velocity > 0.5 && deltaX > 50;

			if (isSwiping && (distanceThreshold || velocityThreshold)) {
				pagerAnimator.completeSwipeDismiss();
			} else {
				pagerAnimator.cancelSwipeDismiss();
			}
		}

		isSwiping = false;
		isHorizontalGesture = false;
	}
</script>

<div
	class="absolute right-0 top-0 h-screen lg:p-2 z-20"
	bind:this={element}
	data-kind="sub"
>
	<div
		class="h-screen lg:rounded-xl overflow-hidden lg:px-2 bg-base-100"
		style="backface-visibility: hidden; -webkit-backface-visibility: hidden;"
		on:touchstart|stopPropagation={handleTouchStart}
		on:touchmove|stopPropagation={handleTouchMove}
		on:touchend|stopPropagation={handleTouchEnd}
	>
		{#if firstPart === 'club'}
			<!-- Club profile is handled by its own +page.svelte at [naddr] -->
		{:else if firstPart === 'player'}
			<PlayerProfile npub={secondPart} />
		{:else if firstPart === 'edit_profile'}
			<EditProfile />
		{:else if firstPart === 'match'}
			<!-- Match page -->
			<div class="p-4">
				<button class="btn btn-sm btn-ghost mb-4" on:click={goBack}>
					← Back
				</button>
				<h2 class="text-xl font-bold">Match Details</h2>
				<p class="text-base-content/60 mt-2">Path: {path}</p>
			</div>
		{:else}
			<!-- Default placeholder -->
			<div class="p-4">
				<button class="btn btn-sm btn-ghost mb-4" on:click={goBack}>
					← Back
				</button>
				<h2 class="text-xl font-bold">Sub-page</h2>
				<p class="text-base-content/60 mt-2">Path: {path}</p>
			</div>
		{/if}
	</div>
</div>
