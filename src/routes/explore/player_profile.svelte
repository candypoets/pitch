<script lang="ts">
	import {
		type ConnectionStatus,
		type ParsedEvent,
		type WorkerMessage,
		MessageType,
		ParsedData
	} from '@candypoets/nipworker';
	import Icon from '@iconify/svelte';
	import { useSubscription } from '@candypoets/nipworker/hooks';
	import {
		asConnectionStatus,
		asKind0,
		asKind10002,
		asParsedEvent,
		fbArray
	} from '@candypoets/nipworker/utils';
	import { normalizeURL } from 'nostr-tools/utils';
	import { onDestroy, onMount } from 'svelte';
	import { nip19 } from 'nostr-tools';

	import { proxyAvatarUrl } from 'src/lib/proxy';
	import { go, goBack } from './modal';
	import { userQuery } from 'src/routes/queries/user';
	import type { Kind10002Parsed } from '@candypoets/nipworker';
	import type { PlayerPosition, PlayerProfile } from 'src/types';
	import { pubkey } from 'src/stores';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';

	// Props
	export let npub: string;

	let profile: PlayerProfile | null = null;
	let headerItem: ParsedEvent | undefined;
	let writeRelays: string[] = [];
	let readRelays: string[] = [];
	let connectionStatus: { [url: string]: ConnectionStatus } = {};

	let sub: (() => void) | undefined;
	let timeout: NodeJS.Timeout | undefined;

	// Subscribe to profile data
	function subscribe() {
		if (!npub) return;
		
		// Convert npub to hex pubkey if needed
		let pubkeyHex = npub;
		if (npub.startsWith('npub')) {
			try {
				const decoded = nip19.decode(npub);
				if (decoded.type === 'npub') {
					pubkeyHex = decoded.data;
				}
			} catch (e) {
				console.error('Failed to decode npub:', e);
				return;
			}
		}

		sub = useSubscription('profile-' + npub, userQuery(pubkeyHex), handleProfileEvents, {});

		// Timeout for relay discovery
		timeout = setTimeout(() => {
			if (writeRelays.length === 0) {
				writeRelays = DEFAULT_RELAYS;
				readRelays = DEFAULT_RELAYS;
			}
		}, 1000);
	}

	function handleProfileEvents(message: WorkerMessage) {
		// Handle connection status
		const status = asConnectionStatus(message);
		if (status) {
			const relayUrl = status.relayUrl()?.toString();
			if (relayUrl) {
				const normalizedUrl = normalizeURL(relayUrl);
				connectionStatus = { ...connectionStatus, [normalizedUrl]: status };
			}
			return;
		}

		const parsedEvent = asParsedEvent(message);
		if (!parsedEvent) return;

		switch (parsedEvent.parsedType()) {
			case ParsedData.Kind0Parsed:
				const k0 = asKind0(parsedEvent);
				if (k0) {
					headerItem = parsedEvent;
					parseProfile(k0);
				}
				break;
			case ParsedData.Kind10002Parsed:
				writeRelays = fbArray(asKind10002(parsedEvent) as Kind10002Parsed, 'relays')
					?.filter((r) => r.write())
					.map((r) => r.url()?.toString())
					.filter(Boolean) as string[];
				readRelays = fbArray(asKind10002(parsedEvent) as Kind10002Parsed, 'relays')
					?.filter((r) => r.read())
					.map((r) => r.url()?.toString())
					.filter(Boolean) as string[];
				break;
		}
	}

	function parseProfile(kind0: Kind0Parsed) {
		try {
			const content = JSON.parse(kind0.content()?.toString() || '{}');
			profile = {
				npub: npub,
				name: kind0.name()?.toString() || content.name || 'Unnamed',
				displayName: kind0.displayName()?.toString() || content.display_name || content.displayName,
				picture: kind0.picture()?.toString() || content.picture,
				about: kind0.about()?.toString() || content.about,
				position: content.position as PlayerPosition,
				foot: content.foot as 'left' | 'right' | 'both',
				clubs: content.clubs || []
			};
		} catch (e) {
			console.error('Failed to parse profile:', e);
			profile = {
				npub,
				name: kind0.name()?.toString() || 'Unnamed',
				picture: kind0.picture()?.toString(),
				about: kind0.about()?.toString(),
				clubs: []
			};
		}
	}

	function unsubscribe() {
		if (timeout) {
			clearTimeout(timeout);
			timeout = undefined;
		}
		sub?.();
		sub = undefined;
	}

	onMount(() => {
		subscribe();
	});

	onDestroy(() => {
		unsubscribe();
	});

	// Check if this is the current user's profile
	$: isOwnProfile = $pubkey === npub || ($pubkey && npub && arePubkeysEqual($pubkey, npub));

	function arePubkeysEqual(a: string, b: string): boolean {
		// Handle both hex and npub formats
		let hexA = a;
		let hexB = b;
		
		if (a.startsWith('npub')) {
			try {
				const decoded = nip19.decode(a);
				if (decoded.type === 'npub') hexA = decoded.data;
			} catch (e) {
				return false;
			}
		}
		
		if (b.startsWith('npub')) {
			try {
				const decoded = nip19.decode(b);
				if (decoded.type === 'npub') hexB = decoded.data;
			} catch (e) {
				return false;
			}
		}
		
		return hexA === hexB;
	}

	function handleEditProfile() {
		go('edit_profile');
	}
</script>

<div class="h-screen overflow-y-auto bg-base-100">
	<!-- Header with back button -->
	<div class="sticky top-0 z-10 bg-base-100/90 backdrop-blur-sm border-b border-base-200">
		<div class="flex items-center justify-between px-4 h-16">
			<button on:click={goBack} class="btn btn-sm btn-ghost">
				<Icon icon="mdi:arrow-left" class="text-lg" />
				<span class="ml-1">Back</span>
			</button>
			{#if isOwnProfile}
				<button on:click={handleEditProfile} class="btn btn-sm btn-primary">
					<Icon icon="mdi:pencil" class="text-lg" />
					<span class="ml-1">Edit</span>
				</button>
			{/if}
		</div>
	</div>

	<!-- Profile Content -->
	<div class="max-w-2xl mx-auto px-4 py-6">
		{#if profile}
			<!-- Profile Header -->
			<div class="flex flex-col items-center mb-8">
				<div class="relative mb-4">
					<img
						src={profile.picture ? proxyAvatarUrl(profile.picture) : '/miss-profile.png'}
						alt={profile.name}
						class="w-32 h-32 rounded-full border-4 border-base-200 object-cover"
					/>
				</div>
				
				<h1 class="text-2xl font-bold text-center">{profile.displayName || profile.name}</h1>
				<p class="text-base-content/60 text-sm mt-1">@{profile.name}</p>
				
				{#if profile.about}
					<p class="text-center text-base-content/80 mt-4 max-w-md">{profile.about}</p>
				{/if}
			</div>

			<!-- Player Stats -->
			{#if profile.position || profile.foot}
				<div class="grid grid-cols-2 gap-4 mb-8">
					{#if profile.position}
						<div class="bg-base-200 rounded-lg p-4 text-center">
							<Icon icon="mdi:soccer" class="text-2xl text-primary mx-auto mb-2" />
							<p class="text-xs text-base-content/60 uppercase tracking-wider">Position</p>
							<p class="font-semibold capitalize">{profile.position}</p>
						</div>
					{/if}
					
					{#if profile.foot}
						<div class="bg-base-200 rounded-lg p-4 text-center">
							<Icon icon="mdi:shoe-print" class="text-2xl text-primary mx-auto mb-2" />
							<p class="text-xs text-base-content/60 uppercase tracking-wider">Preferred Foot</p>
							<p class="font-semibold capitalize">{profile.foot}</p>
						</div>
					{/if}
				</div>
			{/if}

			<!-- Clubs -->
			{#if profile.clubs && profile.clubs.length > 0}
				<div class="mb-8">
					<h2 class="text-lg font-semibold mb-4 flex items-center gap-2">
						<Icon icon="mdi:shield-account" class="text-primary" />
						Clubs
					</h2>
					<div class="space-y-2">
						{#each profile.clubs as clubId}
							<div class="bg-base-200 rounded-lg p-3 flex items-center gap-3">
								<div class="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
									<Icon icon="mdi:shield" class="text-primary" />
								</div>
								<span class="font-medium">{clubId}</span>
							</div>
						{/each}
					</div>
				</div>
			{:else}
				<div class="mb-8">
					<h2 class="text-lg font-semibold mb-4 flex items-center gap-2">
						<Icon icon="mdi:shield-account" class="text-primary" />
						Clubs
					</h2>
					<p class="text-base-content/60 text-center py-4 bg-base-200 rounded-lg">
						No clubs yet
					</p>
				</div>
			{/if}

			<!-- Connection Status -->
			{#if Object.keys(connectionStatus).length > 0}
				<div class="mt-8 pt-6 border-t border-base-200">
					<h3 class="text-sm font-medium text-base-content/60 mb-3">Relay Connections</h3>
					<div class="flex flex-wrap gap-2">
						{#each Object.entries(connectionStatus) as [url, status]}
							<div 
								class="flex items-center gap-1.5 px-2 py-1 rounded-full text-xs"
								class:bg-success/20={status.status()?.toString() === 'true'}
								class:text-success={status.status()?.toString() === 'true'}
								class:bg-error/20={status.status()?.toString() !== 'true'}
								class:text-error={status.status()?.toString() !== 'true'}
							>
								<div 
									class="w-2 h-2 rounded-full"
									class:bg-success={status.status()?.toString() === 'true'}
									class:bg-error={status.status()?.toString() !== 'true'}
								/>
								<span class="truncate max-w-[150px]">{new URL(url).hostname}</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		{:else}
			<!-- Loading State -->
			<div class="flex flex-col items-center justify-center py-16">
				<div class="loading loading-spinner loading-lg text-primary mb-4" />
				<p class="text-base-content/60">Loading profile...</p>
			</div>
		{/if}
	</div>
</div>
