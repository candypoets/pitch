<script lang="ts">
	import { getContext, onMount, setContext } from 'svelte';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import { viewport } from 'src/controller/viewport';
	import { goBack } from './modal';
	
	// Import all modal components
	import Post from '../modals/post.svelte';
	import NewChallenge from '../modals/new_challenge.svelte';
	import NewClub from '../modals/new_club.svelte';
	import Login from '../modals/login.svelte';
	import Wallet from '../modals/wallet.svelte';
	import MatchControl from '../modals/match_control.svelte';
	import ConfirmAttendance from '../modals/confirm_attendance.svelte';
	import SendCashu from '../modals/send_cashu.svelte';
	import ReceiveCashu from '../modals/receive_cashu.svelte';
	import NewDM from '../modals/new_dm.svelte';
	import EditProfile from '../modals/edit_profile.svelte';

	export let path: string;

	let pager: PagerAnimator | undefined = getContext('animator');
	let element: HTMLElement;

	// Touch gesture variables
	let touchStartX = 0;
	let touchStartY = 0;
	let touchStartTime = 0;
	let isSwiping = false;
	let isVerticalGesture = false;

	onMount(() => {
		if (pager && element) {
			pager.registerElement(element);
		}
	});

	setContext('modal', true);

	function handleTouchStart(e: TouchEvent) {
		touchStartX = e.touches[0].clientX;
		touchStartY = e.touches[0].clientY;
		touchStartTime = Date.now();
		isSwiping = false;
		isVerticalGesture = false;
	}

	function handleTouchMove(e: TouchEvent) {
		if (!element || !pager) return;

		const touchCurrentX = e.touches[0].clientX;
		const touchCurrentY = e.touches[0].clientY;
		const deltaX = touchCurrentX - touchStartX;
		const deltaY = touchCurrentY - touchStartY;

		const absDeltaX = Math.abs(deltaX);
		const absDeltaY = Math.abs(deltaY);

		// Determine gesture direction only once
		if (!isVerticalGesture && !isSwiping) {
			if (absDeltaX > 5 || absDeltaY > 5) {
				const isMoreVertical = absDeltaY > absDeltaX;
				const isDownSwipe = deltaY > 0;
				isVerticalGesture = isMoreVertical && isDownSwipe;

				if (!isVerticalGesture) {
					return;
				}
			} else {
				return;
			}
		}

		if (isVerticalGesture && deltaY > 2) {
			isSwiping = true;
			e.preventDefault();
			e.stopPropagation();
			pager.trackSwipeDismiss(0, deltaY);
		}
	}

	function handleTouchEnd(e: TouchEvent) {
		if (!element || !pager) return;

		const touchEndX = e.changedTouches[0].clientX;
		const touchEndY = e.changedTouches[0].clientY;

		if (isVerticalGesture) {
			const finalDeltaX = Math.max(0, touchEndX - touchStartX);
			const finalDeltaY = Math.max(0, touchEndY - touchStartY);
			pager.trackSwipeDismiss(finalDeltaX, finalDeltaY);
			const touchEndTime = Date.now();
			const deltaY = touchEndY - touchStartY;
			const deltaTime = touchEndTime - touchStartTime;
			const containerHeight = element.offsetHeight;

			const velocity = deltaY / deltaTime;
			const distanceThreshold = deltaY > containerHeight / 3;
			const velocityThreshold = velocity > 0.5 && deltaY > 50;

			if (isSwiping && (distanceThreshold || velocityThreshold)) {
				pager.completeSwipeDismiss();
			} else {
				pager.cancelSwipeDismiss();
			}
		}

		isSwiping = false;
		isVerticalGesture = false;
	}
</script>

<div
	class="fixed right-0 top-0 h-screen z-20 backdrop-blur-md"
	bind:this={element}
	on:click|stopPropagation={pager?.goBack}
	style="width: {$viewport.vw * 100}px;"
	data-kind="modal"
>
	<div
		class="m-auto relative overflow-hidden h-full w-feed"
		on:click|stopPropagation
		on:touchstart|stopPropagation={handleTouchStart}
		on:touchmove|stopPropagation={handleTouchMove}
		on:touchend|stopPropagation={handleTouchEnd}
	>
		{#if path.includes('login')}
			<Login />
		{:else if path.includes('reply')}
			<Post reply={path.split(':')?.[1]} />
		{:else if path.includes('repost')}
			<Post repost={path.split(':')?.[1]} />
		{:else if path.includes('post')}
			<Post />
		{:else if path.includes('new_challenge')}
			<NewChallenge />
		{:else if path.includes('new_club')}
			<NewClub />
		{:else if path.includes('new_dm')}
			<NewDM />
		{:else if path.includes('match_control')}
			<MatchControl />
		{:else if path.includes('confirm_attendance')}
			<ConfirmAttendance />
		{:else if path.includes('send_cashu')}
			<SendCashu />
		{:else if path.includes('receive_cashu')}
			<ReceiveCashu />
		{:else if path.includes('wallet')}
			<Wallet />
		{:else if path.includes('profile')}
			<EditProfile />
		{:else}
			<div class="h-full flex flex-col items-center justify-center p-8 bg-base-300">
				<svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 text-base-content/30 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
				</svg>
				<p class="text-base-content/60 text-lg font-medium">Modal: {path}</p>
				<p class="text-base-content/40 text-sm mt-2">This modal is not yet implemented</p>
				<button class="btn btn-primary mt-6" on:click={goBack}>
					<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
					Close
				</button>
			</div>
		{/if}
	</div>
</div>
