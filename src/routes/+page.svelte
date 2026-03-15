<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		// Redirect to /explore on load
		goto('/explore');
	});
</script>

<div class="w-full h-full flex items-center justify-center">
	<div class="loading loading-spinner loading-lg text-primary" />
</div>
