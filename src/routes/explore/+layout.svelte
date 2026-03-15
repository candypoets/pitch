<script lang="ts">
	import { setContext } from 'svelte';
	import { pagerAnimator } from 'src/controller/pager';
	import { page } from '$app/stores';
	import Modal from './modal.svelte';

	// Provide pager animator to children
	$: currentAnimator = $pagerAnimator;
	$: setContext('animator', currentAnimator);

	// Determine if we should show a modal based on the URL
	$: path = $page.params.path || '';
	$: showModal = path.length > 0;
</script>

<div class="w-full h-full relative">
	<slot />

	{#if showModal}
		<Modal {path} />
	{/if}
</div>
