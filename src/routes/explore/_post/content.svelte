<script lang="ts">
	import type { ParsedEvent } from '@candypoets/nipworker';
	import { parseContent, type ContentBlock } from 'src/lib/parseContent';
	import { onMount } from 'svelte';

	export let note: ParsedEvent;
	export let context: ParsedEvent[] = [];
	export let depth = 0;
	export let visible: boolean = false;
	export let showMedia = true;
	export let main = false;

	let parsedContent: ContentBlock[] = [];
	let loading = true;

	onMount(async () => {
		const rawContent = note.content?.()?.toString() || '';
		parsedContent = await parseContent(rawContent);
		loading = false;
	});
</script>

<div
	class:pr-2={!main}
	class:text-sm={!!depth}
	class={'w-full text-wrap whitespace-normal break-words relative' + ($$props.class || '')}
>
	{#if loading}
		<div class="space-y-2 animate-pulse">
			<div class="h-4 bg-base-300 rounded w-3/4"></div>
			<div class="h-4 bg-base-300 rounded w-1/2"></div>
		</div>
	{:else}
		{#each parsedContent as block}
			{#if block.type === 'text'}
				<span class="break-words">
					{@html block.text.replace(/\r\n|\r|\n/g, '<br>')}
				</span>
			{:else if block.type === 'link'}
				<a
					class="text-primary hover:underline break-words break-all"
					href={block.data?.href?.toString() || ''}
					target="_blank"
					rel="noopener noreferrer"
					on:click|stopPropagation
				>
					{block.text}
				</a>
			{:else if block.type === 'npub'}
				<a
					class="text-primary hover:underline"
					on:click|stopPropagation|preventDefault
				>
					@{block.text.slice(0, 20)}...
				</a>
			{:else if block.type === 'nprofile'}
				<a
					class="text-primary hover:underline"
					on:click|stopPropagation|preventDefault
				>
					@{block.text.slice(0, 20)}...
				</a>
			{:else if block.type === 'note'}
				<a
					class="text-primary hover:underline"
					on:click|stopPropagation|preventDefault
				>
					{block.text.slice(0, 20)}...
				</a>
			{:else if block.type === 'nevent'}
				<a
					class="text-primary hover:underline"
					on:click|stopPropagation|preventDefault
				>
					{block.text.slice(0, 20)}...
				</a>
			{:else if block.type === 'naddr'}
				<a
					class="text-primary hover:underline"
					on:click|stopPropagation|preventDefault
				>
					{block.text.slice(0, 20)}...
				</a>
			{:else if block.type === 'hashtag'}
				<a
					class="font-semibold text-primary"
					on:click|stopPropagation|preventDefault
				>
					{block.text}
				</a>
			{:else if block.type === 'code'}
				<pre class="bg-base-300 p-2 rounded text-sm overflow-x-auto my-2"><code>{block.data?.code}</code></pre>
			{:else if block.type === 'image' && showMedia}
				<img
					src={block.data?.src?.toString() || ''}
					alt="Post image"
					class="rounded-lg max-h-96 object-cover my-2"
					loading="lazy"
				/>
			{:else if block.type === 'video' && showMedia}
				<video
					src={block.data?.src?.toString() || ''}
					controls
					class="rounded-lg max-h-96 w-full my-2"
				/>
			{:else if block.type === 'mediaGrid' && showMedia}
				<div class="grid grid-cols-2 gap-2 my-2">
					{#each (block.data?.items || []) as item}
						{#if item.type === 'image'}
							<img
								src={item.src}
								alt="Post image"
								class="rounded-lg h-48 w-full object-cover"
								loading="lazy"
							/>
						{:else}
							<video
								src={item.src}
								controls
								class="rounded-lg h-48 w-full object-cover"
							/>
						{/if}
					{/each}
				</div>
			{/if}
		{/each}
	{/if}
</div>
