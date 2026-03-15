<script lang="ts">
	// Carousel component for image/media display
	// Adapted from nutscash/src/components/Carousel.svelte
	import { onMount } from 'svelte';
	import { spring } from 'svelte/motion';

	export let items: any[] = [];
	export let onClose: (() => void) | undefined = undefined;
	export let currentIndex = 0;
	export let keyboardShortcut = false;
	export let noScroll = false;
	export let verticalPan = true;
	export let onIndexChange: (index: number) => void = () => {};

	let carouselElement: HTMLElement;
	let container: HTMLElement;

	function scrollToIndex(index: number) {
		if (carouselElement) {
			carouselElement.scrollTo({
				left: index * carouselElement.offsetWidth,
				behavior: 'smooth'
			});
			currentIndex = index;
			onIndexChange(index);
		}
	}

	let translateY = spring(0);
	let touchPrevX: number | null = null;
	let touchPrevY: number | null = null;

	function onTouchEnd(event: WheelEvent | TouchEvent) {
		$translateY = 0;
		touchPrevX = null;
		touchPrevY = null;
	}

	function handleScroll(event: WheelEvent | TouchEvent) {
		if ('deltaY' in event) {
			const wheel = event as WheelEvent;
			const dx = wheel.deltaX ?? 0;
			const dy = wheel.deltaY ?? 0;

			if (verticalPan && Math.abs(dy) > Math.abs(dx)) {
				translateY.set($translateY + dy, { hard: true });
				if (noScroll) wheel.preventDefault();
			}
		} else {
			const touchEvent = event as TouchEvent;

			if (touchEvent.type === 'touchmove') {
				const touch = touchEvent.touches[0];
				if (touch) {
					if (touchPrevX === null || touchPrevY === null) {
						touchPrevX = touch.clientX;
						touchPrevY = touch.clientY;
					} else {
						const dx = touch.clientX - touchPrevX;
						const dy = touch.clientY - touchPrevY;

						if (verticalPan && Math.abs(dy) > Math.abs(dx)) {
							translateY.set($translateY + dy, { hard: true });
							if (noScroll) touchEvent.preventDefault();
						}

						touchPrevX = touch.clientX;
						touchPrevY = touch.clientY;
					}
				}
			} else if (touchEvent.type === 'touchend') {
				touchPrevX = null;
				touchPrevY = null;
			}
		}

		if (carouselElement) {
			const newIndex = Math.round(carouselElement.scrollLeft / carouselElement.offsetWidth);
			if (newIndex !== currentIndex) {
				currentIndex = newIndex;
				onIndexChange(currentIndex);
			}
		}
		if (noScroll) event.preventDefault();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!keyboardShortcut) return;
		if (event.key === 'ArrowLeft') {
			scrollToIndex(Math.max(currentIndex - 1, 0));
		} else if (event.key === 'ArrowRight') {
			scrollToIndex(Math.min(currentIndex + 1, items.length - 1));
		} else if (event.key === 'Escape' && onClose) {
			onClose();
		}
	}

	onMount(() => {
		carouselElement.scrollTo({
			left: currentIndex * carouselElement.offsetWidth,
			behavior: 'instant'
		});
	});

	$: scrollToIndex(currentIndex);
</script>

<div
	class="group relative h-full w-full outline-none"
	bind:this={container}
	on:keydown|stopPropagation|preventDefault={handleKeydown}
	tabindex="-1"
	autofocus
>
	<div
		class="bg-transparent scrollbar-hide flex h-full snap-x snap-mandatory items-center gap-4 overflow-x-scroll scroll-smooth rounded-xl"
		bind:this={carouselElement}
		on:touchmove|nonpassive={handleScroll}
		on:touchend={(e) => {
			onTouchEnd(e);
			handleScroll(e);
		}}
		style={`touch-action: pan-x; transform: translateY(${$translateY}px)`}
	>
		{#each items as item, index}
			<div
				class="h-full w-full shrink-0 snap-always overflow-hidden rounded-xl bg-opacity-50"
				class:snap-start={index === 0}
				class:snap-center={index !== 0}
			>
				<slot {item} {index}>Missing template</slot>
			</div>
		{/each}
	</div>

	{#if items.length > 1}
		<div class="absolute bottom-4 flex w-full items-center justify-center gap-1">
			{#each items as _, index (index)}
				<button
					class="border-base-content h-2 w-2 rounded-full border"
					class:bg-white={index === currentIndex}
					on:click={() => scrollToIndex(index)}
				/>
			{/each}
		</div>
		<div
			class="absolute inset-y-0 left-0 flex items-center opacity-0 transition-opacity group-hover:opacity-100"
		>
			<button
				class="rounded-full p-2 text-white"
				class:opacity-0={currentIndex == 0}
				on:click|stopPropagation={() => scrollToIndex(Math.max(currentIndex - 1, 0))}
			>
				<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
				</svg>
			</button>
		</div>
		<div
			class="absolute inset-y-0 right-0 flex items-center opacity-0 transition-opacity group-hover:opacity-100"
		>
			<button
				class="rounded-full p-2 text-white"
				class:opacity-0={currentIndex == items.length - 1}
				on:click|stopPropagation={() =>
					scrollToIndex(Math.min(currentIndex + 1, items.length - 1))}
			>
				<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
				</svg>
			</button>
		</div>
	{/if}
</div>
