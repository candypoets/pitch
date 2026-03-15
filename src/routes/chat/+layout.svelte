<script lang="ts">
	import { setContext } from 'svelte';
	import { pagerAnimator } from 'src/controller/pager';

	// Provide pager animator to children
	$: currentAnimator = $pagerAnimator;
	$: setContext('animator', currentAnimator);
</script>

<div class="w-full h-full relative">
	<slot />
</div>
