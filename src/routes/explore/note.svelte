<script lang="ts">
	import type { ParsedEvent, WorkerMessage } from '@candypoets/nipworker';
	import { useSubscription } from '@candypoets/nipworker/hooks';
	import { nip19 } from 'nostr-tools';
	import type { AddressPointer } from 'nostr-tools/nip19';
	import { getContext, onDestroy } from 'svelte';
	import { uniqBy } from 'lodash';
	import Header from './_post/header.svelte';
	import Content from './_post/content.svelte';
	import Footer from './_post/footer.svelte';
	import { go } from './modal';

	export let main: boolean = false;
	export let noteId: string | undefined = undefined;
	export let naddr: string | undefined = undefined;
	export let context: ParsedEvent[] = [];
	export let note: ParsedEvent | undefined = undefined;
	export let footer: boolean = true;
	export let visible: boolean = false;
	export let depth = 0;

	// Decode naddr when provided
	$: naddrDecoded = (() => {
		if (!naddr) return null;
		try {
			const result = nip19.decode(naddr);
			if (result.type === 'naddr') {
				return result.data as AddressPointer;
			}
		} catch (e) {
			console.error('Failed to decode naddr:', e);
		}
		return null;
	})();

	$: nid = noteId || note?.id()?.toString();

	$: effectiveNid = naddrDecoded
		? `naddr:${naddrDecoded.pubkey}:${naddrDecoded.kind}:${naddrDecoded.identifier}`
		: (nid ?? '');

	let sub: (() => void) | undefined;
	let timeout: ReturnType<typeof setTimeout> | undefined;
	let replies: ParsedEvent[] = [];

	let isImageContext = getContext('imageContext');

	export let relays: string[] = [];

	// Find note from context if not provided directly
	$: if ((noteId || naddr) && context && !note) {
		const foundNote = context.find((event) => {
			if (noteId) {
				return event?.id()!.toString() === noteId;
			}
			if (naddrDecoded && event?.kind() === naddrDecoded.kind) {
				const tags = event?.tags?.() || [];
				const dTag = tags.find((t) => t?.items?.(0)?.toString() === 'd');
				const identifier = dTag ? dTag.items?.(1)?.toString() : '';
				return (
					identifier === naddrDecoded.identifier &&
					event?.pubkey()?.toString() === naddrDecoded.pubkey
				);
			}
			return false;
		});
		if (foundNote) note = foundNote;
	}

	function handleEvents(message: WorkerMessage) {
		const parsedEvent = message.event?.();
		if (parsedEvent) {
			context = uniqBy([...context, parsedEvent], (c) => c?.id()?.fnv1aHash?.());
			if (
				parsedEvent?.id()?.toString() !== nid &&
				!replies.some((r) => r.id()?.fnv1aHash?.() === parsedEvent.id()?.fnv1aHash?.())
			) {
				replies = [...replies, parsedEvent];
			}
		}
	}

	function subscribe() {
		timeout = setTimeout(async () => {
			if (visible && !sub && (nid || naddrDecoded)) {
				sub = useSubscription(
					effectiveNid || 'unknown',
					[
						naddrDecoded
							? {
									authors: [naddrDecoded.pubkey],
									tags: { '#d': [naddrDecoded.identifier] },
									limit: 5,
									relays: relays.slice(0, 5) || []
								}
							: {
									ids: nid ? [nid] : [],
									limit: 5,
									relays: relays.slice(0, 5) || []
								},
						...(naddrDecoded
							? []
							: [{ limit: 10, tags: { '#e': [nid] }, relays: relays || [] }])
					],
					handleEvents
				);
			}
		}, !depth ? 500 : 0);
	}

	function unsubscribe() {
		if (timeout) {
			clearTimeout(timeout);
			timeout = undefined;
			sub?.();
			sub = undefined;
		}
	}

	$: visible == true && (nid || naddrDecoded) ? subscribe() : unsubscribe();

	function goto() {
		if (naddr) {
			go(`naddr:${naddr}`);
		} else {
			const nip19Event = nip19.neventEncode({ id: nid || '', relays });
			go(`nevent:${nip19Event}`);
		}
	}

	onDestroy(unsubscribe);
</script>

<div
	class="py-2 rounded-tl-md backdrop-saturate-150 border-primary-content relative cursor-pointer bg-base-300 bg-opacity-85 mt-1 rounded-lg w-full shadow-widget"
	class:!mt-0={depth > 0}
	class:px-2={!!depth}
	on:click|stopPropagation={goto}
	class:border-l={!!depth}
	class:border-t={!!depth}
	class:hidden={depth > 3}
>
	{#if note}
		<Header {note} {context} {depth} {main} />
		<div class="flex gap-2 w-full" class:!gap-0={!!depth}>
			<div class:min-w-0={!!main || !!depth} class="min-w-8" />
			<div
				class="-mt-3 pr-2 flex-grow"
				class:!mt-0={!!depth || isImageContext}
				class:!mt-2={!!main}
			>
				<Content {note} {context} {visible} {depth} {main} />
			</div>
		</div>
		{#if footer && !depth}
			<Footer {note} {visible} {main} />
		{/if}
	{:else}
		<div class="flex flex-col gap-2">
			<div class="flex items-start justify-between gap-2">
				<div class="flex gap-2 items-center">
					<div class="w-8 h-8 shimmer rounded-full"></div>
					<div class="h-4 shimmer rounded w-24"></div>
				</div>
			</div>
			<div class="flex gap-2 w-full">
				<div class="min-w-8"></div>
				<div class="flex-1 space-y-2">
					<div class="h-4 shimmer rounded w-3/4"></div>
					<div class="h-4 shimmer rounded w-1/2"></div>
				</div>
			</div>
		</div>
	{/if}
</div>

{#each replies.slice(0, 3) as reply}
	<svelte:self note={reply} {context} {visible} depth={depth + 1} showRoot={false} />
{/each}

<style>
	.shimmer {
		background: linear-gradient(90deg, rgba(255, 255, 255, 0.1) 25%, rgba(255, 255, 255, 0.2) 50%, rgba(255, 255, 255, 0.1) 75%);
		background-size: 200% 100%;
		animation: shimmer 1.5s infinite;
	}

	@keyframes shimmer {
		0% {
			background-position: -200% 0;
		}
		100% {
			background-position: 200% 0;
		}
	}
</style>
