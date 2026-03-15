<script lang="ts">
	import { onDestroy } from 'svelte';
	import { useSubscription } from '@candypoets/nipworker/hooks';
	import type { RequestObject, WorkerMessage, ParsedEvent } from '@candypoets/nipworker';
	import { asKind4, asKind1, asParsedEvent, isParsedEvent } from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	import { formatDistanceToNow } from 'date-fns';
	import { nip19 } from 'nostr-tools';

	import { 
		pubkey, 
		conversations, 
		dmEvents, 
		groupEvents,
		addConversation,
		updateConversation,
		addDmEvent,
		addGroupEvent
	} from 'src/stores';
	import { go } from 'src/routes/modals/modal';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';

	// Loading state
	let loading = true;
	let unsubscribeDms: (() => void) | undefined;
	let unsubscribeGroups: (() => void) | undefined;

	// Process DM events into conversations
	$: if ($dmEvents.length > 0) {
		processDmEvents($dmEvents);
	}

	// Process group events into conversations
	$: if ($groupEvents.length > 0) {
		processGroupEvents($groupEvents);
	}

	function processDmEvents(events: ParsedEvent[]) {
		events.forEach((event) => {
			const kind4 = asKind4(event);
			if (!kind4) return;

			// Get the other participant's pubkey
			const recipient = kind4.recipient()?.toString();
			const author = event.pubkey()?.toString();
			if (!recipient || !author || !$pubkey) return;

			// Determine conversation ID (the other person's pubkey)
			const otherPubkey = author === $pubkey ? recipient : author;
			
			// Get content for preview
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const content = (event as any).content?.()?.toString() || '';

			// Check if conversation exists
			const existing = $conversations.find((c) => c.id === otherPubkey && c.type === 'dm');
			if (!existing) {
				addConversation({
					id: otherPubkey,
					type: 'dm',
					name: formatPubkey(otherPubkey),
					lastMessage: content,
					lastMessageTime: event.createdAt(),
					unread: author !== $pubkey ? 1 : 0
				});
			} else {
				// Update if newer
				if (!existing.lastMessageTime || event.createdAt() > existing.lastMessageTime) {
					updateConversation(otherPubkey, {
						lastMessage: content,
						lastMessageTime: event.createdAt(),
						unread: author !== $pubkey ? (existing.unread + 1) : existing.unread
					});
				}
			}
		});
	}

	function processGroupEvents(events: ParsedEvent[]) {
		events.forEach((event) => {
			// Get group tag (g tag)
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const tags = (event as any).tags?.() || [];
			const groupTag = tags.find((t: any) => t.items?.(0)?.toString() === 'g');
			if (!groupTag) return;

			const groupId = groupTag.items?.(1)?.toString();
			if (!groupId) return;

			// Get content for preview
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const content = (event as any).content?.()?.toString() || '';
			const author = event.pubkey()?.toString() || '';

			// Check if conversation exists
			const existing = $conversations.find((c) => c.id === groupId && c.type === 'group');
			if (!existing) {
				addConversation({
					id: groupId,
					type: 'group',
					name: `Club Chat`, // Will be updated with actual club name
					lastMessage: content,
					lastMessageTime: event.createdAt(),
					unread: author !== $pubkey ? 1 : 0
				});
			} else {
				// Update if newer
				if (!existing.lastMessageTime || event.createdAt() > existing.lastMessageTime) {
					updateConversation(groupId, {
						lastMessage: content,
						lastMessageTime: event.createdAt(),
						unread: author !== $pubkey ? (existing.unread + 1) : existing.unread
					});
				}
			}
		});
	}

	function formatPubkey(pubkey: string): string {
		try {
			return nip19.npubEncode(pubkey).slice(0, 12) + '...';
		} catch {
			return pubkey.slice(0, 12) + '...';
		}
	}

	// Subscribe to DMs and group messages
	$: if ($pubkey && !unsubscribeDms) {
		// Subscribe to DMs (Kind 4)
		const dmRequests: RequestObject[] = [
			{
				kinds: [4],
				tags: { '#p': [$pubkey] },
				relays: DEFAULT_RELAYS,
				limit: 100
			},
			{
				kinds: [4],
				authors: [$pubkey],
				relays: DEFAULT_RELAYS,
				limit: 100
			}
		];

		unsubscribeDms = useSubscription('chat_dms', dmRequests, handleDmEvent, {
			closeOnEose: false
		});

		// Subscribe to group messages (Kind 1 with g tag)
		const groupRequests: RequestObject[] = [
			{
				kinds: [1],
				tags: { '#g': [] }, // Subscribe to all groups
				relays: DEFAULT_RELAYS,
				limit: 50
			}
		];

		unsubscribeGroups = useSubscription('chat_groups', groupRequests, handleGroupEvent, {
			closeOnEose: false
		});

		// Loading timeout
		setTimeout(() => {
			loading = false;
		}, 2000);
	}

	function handleDmEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			addDmEvent(parsed);
			loading = false;
		}
	}

	function handleGroupEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			addGroupEvent(parsed);
			loading = false;
		}
	}

	// Derived stores for separating DMs and groups
	$: dmConversations = $conversations
		.filter((c) => c.type === 'dm')
		.sort((a, b) => (b.lastMessageTime || 0) - (a.lastMessageTime || 0));

	$: groupConversations = $conversations
		.filter((c) => c.type === 'group')
		.sort((a, b) => (b.lastMessageTime || 0) - (a.lastMessageTime || 0));

	onDestroy(() => {
		unsubscribeDms?.();
		unsubscribeGroups?.();
	});
</script>

<div class="w-full h-full flex flex-col">
	<!-- Header -->
	<div class="bg-base-300 bg-opacity-80 pt-safe sticky top-0 z-10">
		<div class="flex justify-between w-feed lg:m-auto h-16 items-center px-4">
			<h1 class="text-xl font-bold text-primary">Chat</h1>
			<button class="btn btn-sm btn-primary" on:click={() => go('new_dm')}>
				<Icon icon="material-symbols:chat-add-on-outline-rounded" class="text-lg" />
			</button>
		</div>
	</div>

	<!-- Chat List -->
	<div class="flex-1 overflow-y-auto container-height">
		<div class="w-feed lg:m-auto pb-24">
			{#if !$pubkey}
				<div class="text-center p-8">
					<p class="text-base-content/60">Login to see your chats</p>
					<button class="btn btn-primary mt-4" on:click={() => go('login')}>
						Login
					</button>
				</div>
			{:else if loading && $conversations.length === 0}
				<div class="flex justify-center p-8">
					<div class="loading loading-spinner text-primary" />
				</div>
			{:else if $conversations.length === 0}
				<div class="text-center p-8">
					<div class="mb-4">
						<span class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-base-200 text-primary">
							<Icon icon="material-symbols:chat-bubble-outline" class="text-3xl" />
						</span>
					</div>
					<h3 class="text-xl font-semibold mb-2">No conversations yet</h3>
					<p class="text-base-content/60 mb-4">Start chatting with players and clubs</p>
					<button class="btn btn-primary" on:click={() => go('new_dm')}>
						<Icon icon="material-symbols:chat-add-on-outline-rounded" class="text-lg mr-2" />
						Start a Chat
					</button>
				</div>
			{:else}
				<div class="space-y-1">
					<!-- Direct Messages Section -->
					{#if dmConversations.length > 0}
						<div class="px-4 py-2">
							<h3 class="text-sm font-semibold text-base-content/60 uppercase tracking-wide">
								Direct Messages
							</h3>
						</div>
						{#each dmConversations as conv (conv.id)}
							<a
								href="/chat/dm/{conv.id}"
								class="flex items-center gap-3 p-4 hover:bg-base-200 transition-colors mx-2 rounded-lg"
							>
								<div class="avatar placeholder">
									<div class="w-12 h-12 rounded-full bg-primary text-primary-content">
										<span class="text-lg">{conv.name.slice(0, 2).toUpperCase()}</span>
									</div>
								</div>
								<div class="flex-1 min-w-0">
									<div class="flex justify-between items-center">
										<h4 class="font-medium truncate">{conv.name}</h4>
										{#if conv.lastMessageTime}
											<span class="text-xs text-base-content/50 shrink-0">
												{formatDistanceToNow(conv.lastMessageTime * 1000, { addSuffix: true })}
											</span>
										{/if}
									</div>
									<div class="flex justify-between items-center mt-1">
										<p class="text-sm text-base-content/70 truncate flex-1">
											{conv.lastMessage || 'No messages yet'}
										</p>
										{#if conv.unread > 0}
											<span class="badge badge-primary badge-sm shrink-0 ml-2">
												{conv.unread}
											</span>
										{/if}
									</div>
								</div>
							</a>
						{/each}
					{/if}

					<!-- Club Groups Section -->
					{#if groupConversations.length > 0}
						<div class="px-4 py-2 mt-4">
							<h3 class="text-sm font-semibold text-base-content/60 uppercase tracking-wide">
								Club Groups
							</h3>
						</div>
						{#each groupConversations as conv (conv.id)}
							<a
								href="/chat/group/{conv.id}"
								class="flex items-center gap-3 p-4 hover:bg-base-200 transition-colors mx-2 rounded-lg"
							>
								<div class="avatar placeholder">
									<div class="w-12 h-12 rounded-full bg-secondary text-secondary-content">
										<span class="text-lg">CL</span>
									</div>
								</div>
								<div class="flex-1 min-w-0">
									<div class="flex justify-between items-center">
										<h4 class="font-medium truncate">{conv.name}</h4>
										{#if conv.lastMessageTime}
											<span class="text-xs text-base-content/50 shrink-0">
												{formatDistanceToNow(conv.lastMessageTime * 1000, { addSuffix: true })}
											</span>
										{/if}
									</div>
									<div class="flex justify-between items-center mt-1">
										<p class="text-sm text-base-content/70 truncate flex-1">
											{conv.lastMessage || 'No messages yet'}
										</p>
										{#if conv.unread > 0}
											<span class="badge badge-secondary badge-sm shrink-0 ml-2">
												{conv.unread}
											</span>
										{/if}
									</div>
								</div>
							</a>
						{/each}
					{/if}
				</div>
			{/if}
		</div>
	</div>
</div>
