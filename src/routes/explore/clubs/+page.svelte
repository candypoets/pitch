<script lang="ts">
	import { onMount } from 'svelte';
	import { useSubscription } from '@candypoets/nipworker/hooks';
	import type { RequestObject, WorkerMessage } from '@candypoets/nipworker';
	import { isParsedEvent } from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	import { clubs, addClub, pubkey } from 'src/stores';
	import { go } from 'src/routes/modals/modal';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import { parseClub, formatLocation } from 'src/lib/nostr';
	import type { Club } from 'src/types';

	// Loading state
	let loading = true;
	let unsubscribe: (() => void) | undefined;
	let searchQuery = '';

	// Subscribe to clubs (Kind 30078)
	onMount(() => {
		const requests: RequestObject[] = [
			{
				kinds: [30078],
				limit: 100,
				relays: DEFAULT_RELAYS
			}
		];

		unsubscribe = useSubscription('clubs_list', requests, handleEvent, {
			closeOnEose: false
		});

		// Loading timeout
		setTimeout(() => {
			loading = false;
		}, 2000);

		return () => {
			if (unsubscribe) {
				unsubscribe();
			}
		};
	});

	function handleEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			addClub(parsed);
			loading = false;
		}
	}

	// Parse clubs from store
	$: parsedClubs = $clubs
		.map((event) => parseClub(event as Parameters<typeof parseClub>[0]))
		.filter((c): c is Club => c !== null);

	// Filter clubs by search query
	$: filteredClubs = searchQuery
		? parsedClubs.filter(
				(club) =>
					club.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
					(club.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
					(club.location?.city || '').toLowerCase().includes(searchQuery.toLowerCase())
			)
		: parsedClubs;

	function goToClub(club: Club) {
		go(`club/${club.id}`);
	}

	function createClub() {
		go('new_club');
	}
</script>

<div class="w-full h-full flex flex-col">
	<!-- Header -->
	<div class="bg-base-300 bg-opacity-80 pt-safe sticky top-0 z-10">
		<div class="flex justify-between w-feed lg:m-auto h-16 items-center px-4">
			<div class="flex items-center gap-2">
				<button class="btn btn-sm btn-ghost" on:click={() => go('explore')}>
					<Icon icon="mdi:arrow-left" class="text-lg" />
				</button>
				<h1 class="text-xl font-bold text-primary">Clubs</h1>
			</div>
			<div class="flex gap-2 items-center">
				{#if $pubkey}
					<button class="btn btn-sm btn-primary" on:click={createClub}>
						<Icon icon="mdi:plus" class="text-lg" />
					</button>
				{/if}
			</div>
		</div>
	</div>

	<!-- Search Bar -->
	<div class="px-4 py-3 bg-base-200">
		<div class="join w-full max-w-lg mx-auto">
			<div class="join-item btn btn-outline border-base-300 bg-base-100">
				<Icon icon="mdi:magnify" />
			</div>
			<input
				type="text"
				class="join-item input input-bordered flex-grow"
				placeholder="Search clubs by name, description, or city..."
				bind:value={searchQuery}
			/>
			{#if searchQuery}
				<button
					class="join-item btn btn-ghost"
					on:click={() => (searchQuery = '')}
				>
					<Icon icon="mdi:close" />
				</button>
			{/if}
		</div>
	</div>

	<!-- Clubs List -->
	<div class="flex-1 overflow-y-auto container-height p-4">
		<div class="w-feed lg:m-auto pb-24">
			{#if loading}
				<div class="flex justify-center p-8">
					<div class="loading loading-spinner text-primary" />
				</div>
			{:else if filteredClubs.length === 0}
				<div class="text-center p-8">
					<Icon icon="mdi:shield-account" class="text-6xl text-base-content/20 mx-auto mb-4" />
					{#if searchQuery}
						<p class="text-base-content/60">No clubs found matching "{searchQuery}"</p>
					{:else}
						<p class="text-base-content/60">No clubs yet.</p>
						{#if $pubkey}
							<p class="text-sm mt-2">Be the first to create a club!</p>
							<button class="btn btn-primary mt-4" on:click={createClub}>
								<Icon icon="mdi:plus" class="mr-2" />
								Create Club
							</button>
						{/if}
					{/if}
				</div>
			{:else}
				<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
					{#each filteredClubs as club (club.id)}
						<button
							class="card bg-base-200 shadow-sm hover:shadow-md transition-shadow text-left"
							on:click={() => goToClub(club)}
						>
							<div class="card-body p-4">
								<div class="flex items-start gap-3">
									<div class="avatar">
										<div class="w-16 h-16 rounded-xl bg-base-300">
											{#if club.picture}
												<img
													src={club.picture}
													alt={club.name}
													class="w-full h-full object-cover"
												/>
											{:else}
												<div class="w-full h-full flex items-center justify-center">
													<Icon icon="mdi:shield-account" class="text-3xl text-base-content/30" />
												</div>
											{/if}
										</div>
									</div>
									<div class="flex-1 min-w-0">
										<h3 class="font-bold text-lg truncate">{club.name}</h3>
										{#if club.location?.city}
											<p class="text-sm text-base-content/60 flex items-center gap-1">
												<Icon icon="mdi:map-marker" class="text-xs" />
												<span class="truncate">{club.location.city}</span>
											</p>
										{/if}
										<div class="flex items-center gap-3 mt-2 text-sm text-base-content/50">
											<span class="flex items-center gap-1">
												<Icon icon="mdi:trophy" class="text-xs" />
												ELO {club.elo || 1000}
											</span>
										</div>
									</div>
								</div>
								{#if club.description}
									<p class="text-sm text-base-content/70 mt-3 line-clamp-2">
										{club.description}
									</p>
								{/if}
							</div>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</div>

	<!-- Mobile FAB -->
	{#if $pubkey}
		<button
			class="btn btn-primary btn-circle fixed bottom-20 right-4 lg:hidden shadow-lg z-20"
			on:click={createClub}
		>
			<Icon icon="mdi:plus" class="text-2xl" />
		</button>
	{/if}
</div>

<style>
	.container-height {
		height: calc(100vh - 8rem);
	}
</style>
