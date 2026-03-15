<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { carouselAnimator } from 'src/controller/carousel';
	import { isLoggedIn, formattedBalance } from 'src/stores';
	import { go } from 'src/routes/modals/modal';
	import Icon from '@iconify/svelte';
	import '../app.css';

	$: isExplore = $page.route?.id?.startsWith('/explore');
	$: isChat = $page.route?.id?.startsWith('/chat');
	$: isWallet = $page.route?.id?.includes('/wallet');

	function navigateTo(route: string) {
		goto(route);
	}

	function openWallet() {
		go('wallet');
	}
</script>

<div class="btm-nav lg:hidden bg-base-300 h-20 pb-8 z-50" id="footer">
	<button
		class:text-primary={isExplore}
		class="flex flex-col items-center justify-center gap-1"
		on:click={() => navigateTo('/explore')}
	>
		<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
			<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
		</svg>
		<span class="btm-nav-label text-xs">Explore</span>
	</button>
	
	{#if $isLoggedIn}
		<button
			class:text-primary={isWallet}
			class="flex flex-col items-center justify-center gap-1"
			on:click={openWallet}
		>
			<Icon icon="bitcoin-icons:satoshi-v2-filled" class="h-6 w-6" />
			<span class="btm-nav-label text-xs">{$formattedBalance}</span>
		</button>
	{/if}
	
	<button
		class:text-primary={isChat}
		class="flex flex-col items-center justify-center gap-1"
		on:click={() => navigateTo('/chat')}
	>
		<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
			<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
		</svg>
		<span class="btm-nav-label text-xs">Chat</span>
	</button>
</div>
