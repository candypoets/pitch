<script lang="ts">
	import { ParsedEvent, type ConnectionStatus } from '@candypoets/nipworker';
	import { usePublish } from '@candypoets/nipworker/hooks';
	import { isConnectionStatus } from '@candypoets/nipworker/utils';
	import { Image, X, Send } from 'lucide-svelte';
	import { type EventTemplate } from 'nostr-tools';
	import { getContext, onMount } from 'svelte';
	import { pubkey } from 'src/stores';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import { goBack } from './modal';

	export let placeholder = "What's happening?";
	export let initialContent = '';
	export let onSubmit = (event: EventTemplate) => {};
	export let reply: string | undefined = undefined;
	export let note: ParsedEvent | undefined = undefined;
	export let repost: string | undefined = undefined;

	$: noteId = reply || repost;

	let content = initialContent;
	let isSubmitting = false;
	let pagerAnimator: PagerAnimator | undefined = getContext('animator');

	async function handleSubmit() {
		if (isSubmitting || !content.trim()) return;
		isSubmitting = true;

		let post: EventTemplate = {
			kind: 1,
			created_at: Math.floor(Date.now() / 1000),
			content: content.trim(),
			tags: []
		};

		if (note && reply) {
			// Reply: add e and p tags
			post.tags = [
				['e', reply, '', 'reply'],
				['p', note.pubkey()!.toString()]
			];
		}

		if (note && repost) {
			// Quote repost: add mention
			post.content += '\n\nnostr:' + repost;
			post.tags = [
				['e', repost, '', 'mention'],
				['p', note.pubkey()!.toString()]
			];
		}

		onSubmit(post);

		const id = Math.random().toString(36).substring(2, 9);
		usePublish(id, post, (message) => {
			const status = isConnectionStatus(message);
			if (status) {
				const relayUrl = status.relayUrl()?.toString();
				// Track send status if needed
			}
		});

		isSubmitting = false;
		content = '';
		pagerAnimator?.goBack?.() || goBack();
	}

	function handleKeyDown(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
			handleSubmit();
		}
	}
</script>

<div class="flex flex-col h-screen bg-base-100">
	<!-- Header -->
	<div class="flex items-center justify-between px-4 py-3 border-b border-base-300">
		<button class="btn btn-ghost btn-sm" on:click={goBack}>
			<X class="w-5 h-5" />
		</button>
		<h2 class="text-lg font-semibold">
			{#if reply}
				Reply
			{:else if repost}
				Quote Post
			{:else}
				New Post
			{/if}
		</h2>
		<button
			class="btn btn-primary btn-sm"
			on:click={handleSubmit}
			disabled={isSubmitting || !content.trim()}
		>
			{#if isSubmitting}
				<span class="loading loading-spinner loading-xs"></span>
			{:else}
				<Send class="w-4 h-4 mr-1" />
			{/if}
			Post
		</button>
	</div>

	<!-- Content -->
	<div class="flex-1 p-4 overflow-y-auto">
		{#if note && reply}
			<div class="mb-4 p-3 bg-base-200 rounded-lg text-sm text-base-content/70">
				Replying to note by {note.pubkey()?.toString().slice(0, 16)}...
			</div>
		{/if}

		<textarea
			class="textarea textarea-ghost w-full h-48 resize-none text-lg"
			{placeholder}
			bind:value={content}
			on:keydown={handleKeyDown}
			autofocus
		></textarea>

		<!-- Image upload hint -->
		<p class="text-xs text-base-content/50 mt-2">
			Tip: Paste image URLs directly in your post
		</p>
	</div>

	<!-- Footer -->
	<div class="p-4 border-t border-base-300 flex items-center justify-between">
		<div class="flex gap-2">
			<button class="btn btn-ghost btn-sm" title="Add image (paste URL in text)">
				<Image class="w-5 h-5" />
			</button>
		</div>
		<span class="text-sm text-base-content/50">
			{content.length} chars
		</span>
	</div>
</div>
