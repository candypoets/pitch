<script lang="ts">
	import { onMount } from 'svelte';
	import { useSubscription } from '@candypoets/nipworker/hooks';
	import type { RequestObject, WorkerMessage } from '@candypoets/nipworker';
	import { isParsedEvent } from '@candypoets/nipworker/utils';
	import type { ParsedEvent } from '@candypoets/nipworker';

	import { pubkey, feed, addToFeed, matches, addMatch, parsedMatches } from 'src/stores';
	import { go } from 'src/routes/modals/modal';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import { PitchKind } from 'src/types';
	import MatchCard from './match_card.svelte';
	import Icon from '@iconify/svelte';

	// Feed loading state
	let loading = true;
	let unsubscribe: (() => void) | undefined;
	let matchUnsubscribe: (() => void) | undefined;

	// Subscribe to kind 1 events (posts) and kind 30079 (matches)
	$: if ($pubkey !== undefined && !unsubscribe) {
		const requests: RequestObject[] = [
			{
				kinds: [1],
				limit: 50,
				relays: DEFAULT_RELAYS
			}
		];

		unsubscribe = useSubscription('explore_feed', requests, handleEvent, {
			closeOnEose: false
		});

		// Subscribe to matches
		const matchRequests: RequestObject[] = [
			{
				kinds: [PitchKind.MatchScheduled],
				limit: 50,
				relays: DEFAULT_RELAYS
			}
		];

		matchUnsubscribe = useSubscription('explore_matches', matchRequests, handleMatchEvent, {
			closeOnEose: false
		});

		// Loading timeout
		setTimeout(() => {
			loading = false;
		}, 2000);
	}

	function handleEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			addToFeed(parsed);
			loading = false;
		}
	}

	function handleMatchEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			addMatch(parsed);
			loading = false;
		}
	}

	// Combine feed and matches into a single list sorted by created_at
	$: combinedFeed = [
		...$feed.map((e) => ({ type: 'post' as const, event: e, createdAt: e.createdAt() })),
		...$parsedMatches.map((m) => ({ type: 'match' as const, match: m, createdAt: m.createdAt }))
	].sort((a, b) => b.createdAt - a.createdAt);

	// Helper to get content from ParsedEvent
	function getContent(event: ParsedEvent): string {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const content = (event as any).content?.();
		return content?.toString?.() || '';
	}

	// Helper to get ID from ParsedEvent
	function getId(event: ParsedEvent): string {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const id = (event as any).id?.();
		return id?.toString?.() || '';
	}

	// Helper to get pubkey from ParsedEvent
	function getPubkey(event: ParsedEvent): string {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const pk = (event as any).pubkey?.();
		return pk?.toString?.() || '';
	}

	onMount(() => {
		return () => {
			if (unsubscribe) {
				unsubscribe();
			}
			if (matchUnsubscribe) {
				matchUnsubscribe();
			}
		};
	});
</script>

<div class="w-full h-full flex flex-col">
	<!-- Header -->
	<div class="bg-base-300 bg-opacity-80 pt-safe sticky top-0 z-10">
		<div class="flex justify-between w-feed lg:m-auto h-16 items-center px-4">
			<div class="flex items-center gap-2">
				<h1 class="text-xl font-bold text-primary">Pitch</h1>
			</div>
			<div class="flex gap-2 items-center">
				{#if $pubkey}
					<button class="btn btn-sm btn-ghost" on:click={() => go('profile')}>
						Profile
					</button>
				{:else}
					<button class="btn btn-sm btn-primary" on:click={() => go('login')}>
						Login
					</button>
				{/if}
			</div>
		</div>
	</div>

	<!-- Feed Content -->
	<div class="flex-1 overflow-y-auto container-height">
		<div class="w-feed lg:m-auto pb-24">
			<!-- Action Buttons -->
			<div class="p-4 space-y-3">
				<button
					class="btn btn-primary w-full"
					on:click={() => go('post')}
					disabled={!$pubkey}
				>
					{#if $pubkey}
						<Icon icon="mdi:pencil" class="w-4 h-4 mr-2" />
						What's happening?
					{:else}
						Login to post
					{/if}
				</button>
				<button
					class="btn btn-secondary w-full"
					on:click={() => go('new_challenge')}
					disabled={!$pubkey}
				>
					{#if $pubkey}
						<Icon icon="mdi:soccer" class="w-4 h-4 mr-2" />
						Create Match Challenge
					{:else}
						Login to create match
					{/if}
				</button>
			</div>

			<!-- Feed Items -->
			{#if loading}
				<div class="flex justify-center p-8">
					<div class="loading loading-spinner text-primary" />
				</div>
			{:else if combinedFeed.length === 0}
				<div class="text-center p-8 text-base-content/60">
					<p>No content yet.</p>
					<p class="text-sm mt-2">Be the first to post or create a match!</p>
				</div>
			{:else}
				<div class="space-y-4 px-4">
					{#each combinedFeed as item (item.type === 'post' ? getId(item.event) : item.match.id)}
						{#if item.type === 'post'}
							<div class="card bg-base-200 shadow-sm">
								<div class="card-body p-4">
									<p class="text-sm text-base-content/60 mb-2">
										{getPubkey(item.event).slice(0, 16)}...
									</p>
									<p class="whitespace-pre-wrap">{getContent(item.event)}</p>
									<p class="text-xs text-base-content/40 mt-2">
										{new Date(item.event.createdAt() * 1000).toLocaleString()}
									</p>
								</div>
							</div>
						{:else}
							<MatchCard match={item.match} />
						{/if}
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
