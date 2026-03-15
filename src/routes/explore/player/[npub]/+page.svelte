<script lang="ts">
	import { page } from '$app/stores';
	import PlayerProfile from '../../player_profile.svelte';

	$: npub = $page.params.npub || '';
</script>

<PlayerProfile {npub} />
