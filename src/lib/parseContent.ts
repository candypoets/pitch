// Content parsing - Parse Nostr content with NIP-27 references
// Adapted from nutscash

import { nip19, nip27 } from 'nostr-tools';
import { marked } from 'marked';

export type ContentBlock = {
	type:
		| 'text'
		| 'image'
		| 'video'
		| 'mediaGrid'
		| 'code'
		| 'link'
		| 'npub'
		| 'nprofile'
		| 'note'
		| 'nevent'
		| 'naddr'
		| 'hashtag';
	text: string;
	data?: Record<string, unknown>;
};

const MARKDOWN_LINK_PLACEHOLDER = '\x00LINK\x00';

/**
 * Parse content using NIP-27 to extract references, URLs, images, videos
 */
export async function parseContent(content: string): Promise<ContentBlock[]> {
	const blocks: ContentBlock[] = [];

	// Step 1: Extract and protect markdown links
	const markdownLinks: Array<{ text: string; url: string; fullMatch: string }> = [];
	let protectedContent = content.replace(
		/\[([^\]]+)\]\(([^)]+)\)/g,
		(match, linkText, url) => {
			markdownLinks.push({ text: linkText, url, fullMatch: match });
			return MARKDOWN_LINK_PLACEHOLDER;
		}
	);

	// Step 2: Use NIP-27 to parse the protected content
	const nip27Blocks = Array.from(nip27.parse(protectedContent));

	let linkIndex = 0;
	for (const block of nip27Blocks) {
		switch (block.type) {
			case 'text': {
				const textWithLinks = restoreMarkdownLinks(block.text, markdownLinks, linkIndex);
				linkIndex = textWithLinks.newIndex;
				const textBlocks = await parseTextBlock(textWithLinks.text);
				blocks.push(...textBlocks);
				break;
			}
			case 'reference': {
				const refBlock = parseReferenceBlock(block.pointer);
				if (refBlock) {
					blocks.push(refBlock);
				}
				break;
			}
			case 'url': {
				if (block.url !== MARKDOWN_LINK_PLACEHOLDER) {
					blocks.push({
						type: 'link',
						text: block.url,
						data: { href: block.url }
					});
				}
				break;
			}
			case 'image': {
				blocks.push({
					type: 'image',
					text: block.url,
					data: { src: block.url }
				});
				break;
			}
			case 'video': {
				blocks.push({
					type: 'video',
					text: block.url,
					data: { src: block.url }
				});
				break;
			}
			case 'audio':
			case 'relay': {
				blocks.push({
					type: 'link',
					text: block.url,
					data: { href: block.url }
				});
				break;
			}
		}
	}

	return groupMediaIntoGrids(blocks);
}

function restoreMarkdownLinks(
	text: string,
	links: Array<{ text: string; url: string; fullMatch: string }>,
	startIndex: number
): { text: string; newIndex: number } {
	let result = text;
	let currentIndex = startIndex;

	while (result.includes(MARKDOWN_LINK_PLACEHOLDER) && currentIndex < links.length) {
		const link = links[currentIndex];
		result = result.replace(MARKDOWN_LINK_PLACEHOLDER, link.fullMatch);
		currentIndex++;
	}

	return { text: result, newIndex: currentIndex };
}

async function parseTextBlock(text: string): Promise<ContentBlock[]> {
	const blocks: ContentBlock[] = [];

	const patterns = [
		{
			type: 'code' as const,
			regex: /```([\s\S]*?)```/g,
			processMatch: (match: RegExpExecArray) => ({
				type: 'code' as const,
				text: match[0],
				data: { code: match[1] }
			})
		},
		{
			type: 'hashtag' as const,
			// Match hashtags that are not part of a URL
			regex: /(?<![^\s"'(])(#[a-zA-Z0-9_]+)(?![a-zA-Z0-9_])/g,
			processMatch: (match: RegExpExecArray) => ({
				type: 'hashtag' as const,
				text: match[0],
				data: { tag: match[0].substring(1) }
			})
		}
	];

	const allMatches: Array<{
		start: number;
		end: number;
		block: ContentBlock;
	}> = [];

	for (const pattern of patterns) {
		let match: RegExpExecArray | null;
		pattern.regex.lastIndex = 0;

		while ((match = pattern.regex.exec(text)) !== null) {
			const start = match.index;
			const end = start + match[0].length;
			const block = pattern.processMatch(match);
			allMatches.push({ start, end, block });
		}
	}

	allMatches.sort((a, b) => a.start - b.start);

	const filteredMatches: typeof allMatches = [];
	for (const match of allMatches) {
		const overlaps = filteredMatches.some(
			(existing) =>
				(match.start >= existing.start && match.start < existing.end) ||
				(match.end > existing.start && match.end <= existing.end) ||
				(match.start <= existing.start && match.end >= existing.end)
		);
		if (!overlaps) {
			filteredMatches.push(match);
		}
	}

	filteredMatches.sort((a, b) => a.start - b.start);

	let lastIndex = 0;
	for (const { start, end, block } of filteredMatches) {
		if (start > lastIndex) {
			blocks.push({
				type: 'text',
				text: text.substring(lastIndex, start)
			});
		}
		blocks.push(block);
		lastIndex = end;
	}

	if (lastIndex < text.length) {
		blocks.push({
			type: 'text',
			text: text.substring(lastIndex)
		});
	}

	if (blocks.length === 0 && text) {
		blocks.push({ type: 'text', text });
	}

	return blocks;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseReferenceBlock(pointer: any): ContentBlock | null {
	try {
		if ('pubkey' in pointer && !('identifier' in pointer)) {
			const bech32 = nip19.npubEncode(pointer.pubkey);
			return {
				type: 'npub',
				text: `nostr:${bech32}`,
				data: { decoded: pointer, bech32 }
			};
		} else if ('identifier' in pointer) {
			const bech32 = nip19.naddrEncode({
				kind: pointer.kind,
				pubkey: pointer.pubkey,
				identifier: pointer.identifier,
				relays: pointer.relays
			});
			return {
				type: 'naddr',
				text: `nostr:${bech32}`,
				data: { decoded: pointer, bech32 }
			};
		} else if ('id' in pointer) {
			const bech32 = nip19.noteEncode(pointer.id);
			return {
				type: 'note',
				text: `nostr:${bech32}`,
				data: { decoded: pointer, bech32 }
			};
		}
	} catch (e) {
		console.error('Failed to parse reference:', e);
	}
	return null;
}

function groupMediaIntoGrids(blocks: ContentBlock[]): ContentBlock[] {
	const processedBlocks: ContentBlock[] = [];
	let mediaGroup: ContentBlock[] = [];

	for (let i = 0; i < blocks.length; i++) {
		const block = blocks[i];

		if (block.type === 'image' || block.type === 'video') {
			mediaGroup.push(block);
			continue;
		}

		if (block.type === 'text' && /^\s+$/.test(block.text)) {
			if (
				mediaGroup.length > 0 &&
				i + 1 < blocks.length &&
				(blocks[i + 1].type === 'image' || blocks[i + 1].type === 'video')
			) {
				continue;
			}
		}

		if (mediaGroup.length > 0) {
			if (mediaGroup.length > 1) {
				processedBlocks.push({
					type: 'mediaGrid',
					text: mediaGroup.map((m) => m.text).join('\n'),
					data: {
						items: mediaGroup.map((m) => ({
							type: m.type,
							src: m.data?.src
						}))
					}
				});
			} else {
				processedBlocks.push(mediaGroup[0]);
			}
			mediaGroup = [];
		}

		processedBlocks.push(block);
	}

	if (mediaGroup.length > 0) {
		if (mediaGroup.length > 1) {
			processedBlocks.push({
				type: 'mediaGrid',
				text: mediaGroup.map((m) => m.text).join('\n'),
				data: {
					items: mediaGroup.map((m) => ({
						type: m.type,
						src: m.data?.src
					}))
				}
			});
		} else {
			processedBlocks.push(mediaGroup[0]);
		}
	}

	return processedBlocks;
}

export function renderMarkdown(content: string): string {
	return marked.parse(content, {
		breaks: true,
		gfm: true,
		async: false
	}) as string;
}
