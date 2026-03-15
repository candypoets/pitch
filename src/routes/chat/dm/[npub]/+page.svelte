<script lang="ts">
	import { page } from '$app/stores';
	import { onDestroy, onMount, tick } from 'svelte';
	import { useSubscription, usePublish } from '@candypoets/nipworker/hooks';
	import type { RequestObject, WorkerMessage, ParsedEvent } from '@candypoets/nipworker';
	import { asKind4, asParsedEvent, isParsedEvent } from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	import { formatDistanceToNow } from 'date-fns';
	import { nip19 } from 'nostr-tools';
	import { getEventHash, type UnsignedEvent } from 'nostr-tools';

	import { pubkey, chatMessages, addChatMessage } from 'src/stores';
	import { goBack } from 'src/routes/modals/modal';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';

	// Get npub from URL params
	$: otherPubkey = $page.params.npub || '';

	// Messages for this conversation
	let messages: ParsedEvent[] = [];
	let newMessage = '';
	let messagesContainer: HTMLDivElement;
	let loading = true;
	let unsubscribe: (() => void) | undefined;

	// Format pubkey to npub for display
	function formatPubkey(pubkey: string): string {
		try {
			return nip19.npubEncode(pubkey).slice(0, 16) + '...';
		} catch {
			return pubkey.slice(0, 16) + '...';
		}
	}

	// Subscribe to DM conversation
	$: if (otherPubkey && $pubkey && !unsubscribe) {
		loading = true;
		
		const requests: RequestObject[] = [
			{
				kinds: [4],
				authors: [otherPubkey],
				tags: { '#p': [$pubkey] },
				relays: DEFAULT_RELAYS,
				limit: 100
			},
			{
				kinds: [4],
				authors: [$pubkey],
				tags: { '#p': [otherPubkey] },
				relays: DEFAULT_RELAYS,
				limit: 100
			}
		];

		unsubscribe = useSubscription(`dm_${otherPubkey}`, requests, handleEvent, {
			closeOnEose: false
		});

		// Loading timeout
		setTimeout(() => {
			loading = false;
		}, 1500);
	}

	function handleEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed && asKind4(parsed)) {
			// Add to messages if not already present
			const eventId = parsed.id()?.toString();
			const exists = messages.some((m) => m.id()?.toString() === eventId);
			if (!exists) {
				messages = [...messages, parsed].sort((a, b) => a.createdAt() - b.createdAt());
				loading = false;
				scrollToBottom();
			}
		}
	}

	function scrollToBottom() {
		tick().then(() => {
			if (messagesContainer) {
				messagesContainer.scrollTop = messagesContainer.scrollHeight;
			}
		});
	}

	async function sendMessage() {
		if (!newMessage.trim() || !$pubkey) return;

		const content = newMessage.trim();
		newMessage = '';

		// Create Kind 4 event (unsigned)
		const event: UnsignedEvent = {
			kind: 4,
			pubkey: $pubkey,
			content: content,
			created_at: Math.floor(Date.now() / 1000),
			tags: [['p', otherPubkey]]
		};

		// Publish via nipworker (signing happens in worker)
		usePublish('dm_send_' + Date.now(), event);

		// Optimistic UI - add to messages immediately
		// The actual event will come back via subscription
	}

	function isOutgoing(msg: ParsedEvent): boolean {
		return msg.pubkey()?.toString() === $pubkey;
	}

	function getContent(msg: ParsedEvent): string {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		return (msg as any).content?.()?.toString() || '';
	}

	function shouldShowDate(msg: ParsedEvent, index: number): boolean {
		if (index === 0) return true;
		const prev = messages[index - 1];
		const diff = Math.abs(msg.createdAt() - prev.createdAt());
		return diff > 3600; // Show date if more than 1 hour apart
	}

	onDestroy(() => {
		unsubscribe?.();
	});
</script>

<div class="w-full h-full flex flex-col bg-base-100">
	<!-- Header -->
	<div class="bg-base-300 bg-opacity-80 pt-safe sticky top-0 z-10">
		<div class="flex items-center gap-3 w-feed lg:m-auto h-16 px-4">
			<button class="btn btn-circle btn-sm btn-ghost" on:click={goBack}>
				<Icon icon="mingcute:left-line" class="text-xl" />
			</button>
			<div class="flex items-center gap-3">
				<div class="avatar placeholder">
					<div class="w-10 h-10 rounded-full bg-primary text-primary-content">
						<span>{formatPubkey(otherPubkey).slice(0, 2).toUpperCase()}</span>
					</div>
				</div>
				<div>
					<h2 class="font-semibold">{formatPubkey(otherPubkey)}</h2>
					<p class="text-xs text-base-content/60">Encrypted conversation</p>
				</div>
			</div>
		</div>
	</div>

	<!-- Messages -->
	<div 
		class="flex-1 overflow-y-auto p-4 space-y-2"
		bind:this={messagesContainer}
	>
		{#if loading}
			<div class="flex justify-center p-8">
				<div class="loading loading-spinner text-primary" />
			</div>
		{:else if messages.length === 0}
			<div class="text-center p-8 text-base-content/60">
				<p>No messages yet.</p>
				<p class="text-sm mt-2">Start the conversation!</p>
			</div>
		{:else}
			{#each messages as msg, index (msg.id()?.toString())}
				<!-- Date separator -->
				{#if shouldShowDate(msg, index)}
					<div class="flex justify-center my-4">
						<div class="bg-base-300 px-3 py-1 rounded-full">
							<span class="text-xs text-base-content/60">
								{formatDistanceToNow(msg.createdAt() * 1000, { addSuffix: true })}
							</span>
						</div>
					</div>
				{/if}

				<!-- Message bubble -->
				<div 
					class="flex w-full"
					class:justify-end={isOutgoing(msg)}
					class:justify-start={!isOutgoing(msg)}
				>
					<div 
						class="max-w-[75%] px-4 py-2 rounded-2xl text-sm"
						class:bg-primary={isOutgoing(msg)}
						class:text-primary-content={isOutgoing(msg)}
						class:bg-base-200={!isOutgoing(msg)}
						class:text-base-content={!isOutgoing(msg)}
						class:rounded-br-md={isOutgoing(msg)}
						class:rounded-bl-md={!isOutgoing(msg)}
					>
						<p class="whitespace-pre-wrap">{getContent(msg)}</p>
						<p 
							class="text-xs mt-1 opacity-70"
							class:text-right={isOutgoing(msg)}
						>
							{new Date(msg.createdAt() * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
						</p>
					</div>
				</div>
			{/each}
		{/if}
	</div>

	<!-- Input -->
	<div class="bg-base-300 bg-opacity-80 pb-safe px-4 py-3">
		<div class="w-feed lg:m-auto flex gap-2">
			<input
				type="text"
				class="input input-bordered flex-1"
				placeholder="Type a message..."
				bind:value={newMessage}
				on:keydown={(e) => e.key === 'Enter' && sendMessage()}
				disabled={!$pubkey}
			/>
			<button 
				class="btn btn-primary"
				on:click={sendMessage}
				disabled={!newMessage.trim() || !$pubkey}
			>
				<Icon icon="mingcute:send-line" class="text-lg" />
			</button>
		</div>
	</div>
</div>
