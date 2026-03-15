// Nostr Controller - nipworker integration following nutscash patterns

import { derived, writable, type Writable } from 'svelte/store';
import type { ParsedEvent } from '@candypoets/nipworker';
import { asKind0, asKind3, asKind10002, fbArray } from '@candypoets/nipworker/utils';
import type { Kind3Parsed, Kind10002Parsed } from '@candypoets/nipworker';

// === RESOLVABLE PROMISE HELPER ===

export const resolvable = <T = any>() => {
	let resolve: (args?: T) => void;
	const promise = new Promise<T>((res) => {
		resolve = res as (args?: T) => void;
	});
	return {
		promise,
		resolve: (args?: T) => resolve(args)
	};
};

// === PROFILE STORES ===

// Kind 0 - Player profile
export const kind0: Writable<ParsedEvent | undefined> = writable();
export const kind0Ready = resolvable<ParsedEvent>();

// Kind 3 - Contacts/following
export const kind3: Writable<ParsedEvent | undefined> = writable();
export const kind3Ready = resolvable<ParsedEvent>();

// Kind 10002 - Relay list
export const kind10002: Writable<ParsedEvent | undefined> = writable();
export const kind10002Ready = resolvable<ParsedEvent>();

// === DERIVED STORES ===

// Follows list from kind 3
export const follows = derived(kind3, ($kind3) => {
	if (!$kind3) return [];
	const parsed = asKind3($kind3);
	if (!parsed) return [];
	return fbArray(parsed as Kind3Parsed, 'contacts').map((c) => ({
		pubkey: c.pubkey()?.toString(),
		relay: c.relays(0)?.toString()
	}));
});

// Read relays from kind 10002
export const readRelays = derived(kind10002, ($kind10002) => {
	if (!$kind10002) return [];
	const parsed = asKind10002($kind10002);
	if (!parsed) return [];
	return fbArray(parsed as Kind10002Parsed, 'relays')
		.filter((r) => r.read())
		.map((r) => r.url()?.toString())
		.filter((url): url is string => !!url);
});

// Write relays from kind 10002
export const writeRelays = derived(kind10002, ($kind10002) => {
	if (!$kind10002) return [];
	const parsed = asKind10002($kind10002);
	if (!parsed) return [];
	return fbArray(parsed as Kind10002Parsed, 'relays')
		.filter((r) => r.write())
		.map((r) => r.url()?.toString())
		.filter((url): url is string => !!url);
});

// === DEFAULT RELAYS ===

export const DEFAULT_RELAYS = [
	'wss://relay.damus.io',
	'wss://relay.nostr.band',
	'wss://purplepag.es'
];

// === PIPELINE HELPERS ===

export function createDefaultPipeline(subId: string): unknown[] {
	// Return minimal pipeline - nipworker handles parsing
	return [];
}

// === PROFILE PARSING HELPERS ===

export function getProfileName(event: ParsedEvent | undefined): string {
	if (!event) return 'Anonymous';
	const parsed = asKind0(event);
	return parsed?.name()?.toString() || 'Anonymous';
}

export function getProfilePicture(event: ParsedEvent | undefined): string {
	if (!event) return '/miss-profile.png';
	const parsed = asKind0(event);
	return parsed?.picture()?.toString() || '/miss-profile.png';
}

export function getProfileAbout(event: ParsedEvent | undefined): string {
	if (!event) return '';
	const parsed = asKind0(event);
	return parsed?.about()?.toString() || '';
}
