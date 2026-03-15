<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import NewDMModal from 'src/routes/modals/new_dm.svelte';

	let pagerAnimator: PagerAnimator | undefined = getContext('animator');
	let element: HTMLElement;

	onMount(() => {
		if (pagerAnimator && element) {
			pagerAnimator.registerElement(element);
		}
	});
</script>

<div
	class="absolute right-0 top-0 h-screen w-full z-20"
	bind:this={element}
	data-kind="modal"
>
	<NewDMModal />
</div>
