<script lang="ts">
	import type { ParsedEvent, ConnectionStatus, WorkerMessage } from '@candypoets/nipworker';
	import { usePublish, useSubscription } from '@candypoets/nipworker/hooks';
	import { isConnectionStatus } from '@candypoets/nipworker/utils';
	import { Send, MessageCircle, Repeat2, Heart } from 'lucide-svelte';
	import { kinds, type EventTemplate } from 'nostr-tools';
	import { onDestroy } from 'svelte';
	import { pubkey } from 'src/stores';
	import { go } from '../modal';

	export let note: ParsedEvent;
	export let visible: boolean;
	export let main = false;

	let sub: (() => void) | undefined;
	let relays: string[] = [];

	let reactionCount = 0;
	let replyCount = 0;
	let repostCount = 0;
	let liked = false;
	let replied = false;
	let reposted = false;
	let timeout: ReturnType<typeof setTimeout> | undefined;

	let decoded = {
		id: note.id()!.toString(),
		pubkey: note.pubkey()!.toString()
	};

	function handleEvents(message: WorkerMessage) {
		const status = isConnectionStatus(message);
		if (status) {
			// Handle connection status if needed
		}
	}

	function subscribe() {
		timeout = setTimeout(async () => {
			if (visible) {
				// Subscribe to reactions, replies, reposts
				sub = useSubscription(
					'f_' + decoded.id,
					[
						{
							kinds: [1, 6, 7],
							tags: { '#e': [decoded.id] },
							relays: []
						}
					],
					handleEvents
				);
			}
		}, 700);
	}

	function unsubscribe() {
		if (timeout) {
			clearTimeout(timeout);
			timeout = undefined;
			sub?.();
		}
	}

	function sendReaction() {
		if (!$pubkey) {
			go('login');
			return;
		}
		const event: EventTemplate = {
			kind: kinds.Reaction,
			tags: [
				['e', decoded.id],
				['p', decoded.pubkey]
			],
			content: '+',
			created_at: Math.floor(Date.now() / 1000)
		};

		usePublish('reaction_' + decoded.id, event, (message: WorkerMessage) => {
			const status = isConnectionStatus(message);
			if (status) {
				// Track status
			}
		});

		liked = true;
		reactionCount++;
	}

	function sendRepost() {
		if (!$pubkey) {
			go('login');
			return;
		}
		const event: EventTemplate = {
			kind: kinds.Repost,
			tags: [
				['e', decoded.id],
				['p', decoded.pubkey]
			],
			content: JSON.stringify(note),
			created_at: Math.floor(Date.now() / 1000)
		};

		usePublish('repost_' + decoded.id, event, (message: WorkerMessage) => {
			const status = isConnectionStatus(message);
			if (status) {
				// Track status
			}
		});

		reposted = true;
		repostCount++;
	}

	onDestroy(unsubscribe);

	$: visible ? subscribe() : unsubscribe();
</script>

<div class="flex items-center gap-4 px-2 w-full h-6 pl-10 mt-2" class:!pl-2={main}>
	<div class="flex items-center gap-4 flex-1">
		<!-- Reply Button -->
		<button
			class="flex items-center gap-1 text-base-content/60 hover:text-primary transition-colors"
			on:click|stopPropagation={() => go('reply:' + note.id()?.toString())}
		>
			<MessageCircle class="w-4 h-4" />
			<span class="text-xs">{replyCount || ''}</span>
		</button>

		<!-- Repost Button -->
		<button
			class="flex items-center gap-1 text-base-content/60 hover:text-green-500 transition-colors"
			class:text-green-500={reposted}
			on:click|stopPropagation={sendRepost}
			disabled={reposted}
		>
			<Repeat2 class="w-4 h-4" />
			<span class="text-xs">{repostCount || ''}</span>
		</button>

		<!-- Like Button -->
		<button
			class="flex items-center gap-1 text-base-content/60 hover:text-red-500 transition-colors"
			class:text-red-500={liked}
			on:click|stopPropagation={sendReaction}
			disabled={liked}
		>
			<Heart class="w-4 h-4" class:fill-current={liked} />
			<span class="text-xs">{reactionCount || ''}</span>
		</button>
	</div>

	<!-- Share Button -->
	<button
		class="flex items-center gap-1 text-base-content/60 hover:text-primary transition-colors"
		on:click|stopPropagation={() => go('share:' + note.id()?.toString())}
	>
		<Send class="w-4 h-4" />
	</button>
</div>
