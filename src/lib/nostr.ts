// Nostr helper functions for Pitch
// Handles parsing and encoding of Nostr events

import { nip19 } from 'nostr-tools';
import type { Club, ClubMember, Location } from '../types';

/**
 * Generate naddr for a club (Kind 30078)
 */
export function generateClubNaddr(pubkey: string, identifier: string): string {
	return nip19.naddrEncode({
		kind: 30078,
		pubkey,
		identifier
	});
}

/**
 * Parse club naddr to get identifier info
 */
export function parseClubNaddr(naddr: string): { kind: number; pubkey: string; identifier: string } | null {
	try {
		const decoded = nip19.decode(naddr);
		if (decoded.type === 'naddr') {
			return decoded.data as { kind: number; pubkey: string; identifier: string };
		}
	} catch (e) {
		console.error('Failed to decode naddr:', e);
	}
	return null;
}

/**
 * Extract tags from a generic event
 */
export function extractTags(event: { tags?: () => string[][] } | undefined): string[][] {
	if (!event) return [];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const tags = (event as any).tags?.();
	return tags || [];
}

/**
 * Get a specific tag value by name
 */
export function getTagValue(tags: string[][], name: string): string | undefined {
	const tag = tags.find((t) => t[0] === name);
	return tag?.[1];
}

/**
 * Get all tag values by name
 */
export function getAllTagValues(tags: string[][], name: string): string[] {
	return tags.filter((t) => t[0] === name).map((t) => t[1]);
}

/**
 * Parse club from Kind 30078 event
 */
export function parseClub(event: {
	id: () => { toString: () => string };
	pubkey: () => { toString: () => string };
	content: () => { toString: () => string };
	tags: () => string[][];
	createdAt: () => number;
}): Club | null {
	try {
		const id = event.id().toString();
		const pubkey = event.pubkey().toString();
		const content = JSON.parse(event.content().toString() || '{}');
		const tags = event.tags();
		const createdAt = event.createdAt();

		const identifier = getTagValue(tags, 'd');
		if (!identifier) return null;

		const naddr = generateClubNaddr(pubkey, identifier);

		return {
			id: naddr,
			identifier,
			npub: pubkey,
			name: content.name || 'Unnamed Club',
			description: content.description,
			picture: content.picture,
			location: content.location,
			elo: content.elo || 1000,
			createdAt,
			rawEvent: event
		};
	} catch (e) {
		console.error('Failed to parse club:', e);
		return null;
	}
}

/**
 * Parse club members from Kind 30082 events
 */
export function parseClubMembers(events: Array<{
	pubkey: () => { toString: () => string };
	content: () => { toString: () => string };
	tags: () => string[][];
	createdAt: () => number;
}>): ClubMember[] {
	return events.map((event) => {
		try {
			const content = JSON.parse(event.content().toString() || '{}');
			const tags = event.tags();
			const npub = getTagValue(tags, 'p') || event.pubkey().toString();

			return {
				npub,
				role: content.role || 'player',
				joinedAt: event.createdAt()
			};
		} catch (e) {
			return null;
		}
	}).filter(Boolean) as ClubMember[];
}

/**
 * Get club identifier from naddr
 */
export function getClubIdentifierFromNaddr(naddr: string): string | null {
	const parsed = parseClubNaddr(naddr);
	return parsed?.identifier || null;
}

/**
 * Format location for display
 */
export function formatLocation(location?: Location): string {
	if (!location) return '';
	const parts = [location.address, location.city, location.country].filter(Boolean);
	return parts.join(', ');
}

/**
 * Generate unique club identifier
 */
export function generateClubIdentifier(name: string): string {
	const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
	const timestamp = Date.now().toString(36);
	return `${slug}-${timestamp}`;
}
