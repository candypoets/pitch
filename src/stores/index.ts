// Pitch Stores - Following nutscash patterns

import { writable, derived, type Writable } from 'svelte/store';
import { manager } from '@candypoets/nipworker';
import { nip19, getPublicKey } from 'nostr-tools';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';
import type { ParsedEvent } from '@candypoets/nipworker';
import type { Notification, CurrentView, MatchEvent, MatchResult } from '../types';

// === CHAT TYPES ===

export interface Conversation {
	id: string;  // npub for DM, naddr for group
	type: 'dm' | 'group';
	name: string;
	picture?: string;
	lastMessage?: string;
	lastMessageTime?: number;
	unread: number;
}

export interface ChatMessage {
	event: ParsedEvent;
	conversationId: string;
	isOutgoing: boolean;
}

// Re-export wallet stores
export * from './wallet';

// === AUTHENTICATION ===

export const pubkey: Writable<string | null> = writable(null);
export const isLoggingIn = writable(false);

// === NOSTR EVENT STORES ===

// Kind 30078 - Clubs
export const clubs: Writable<ParsedEvent[]> = writable([]);

// Kind 30079, 30080 - Matches
export const matches: Writable<ParsedEvent[]> = writable([]);

// Kind 1, 1111 - Feed posts and comments
export const feed: Writable<ParsedEvent[]> = writable([]);

// === LIVE MATCH STORES ===

// Match events (Kind 30090) - keyed by match ID
export const matchEvents: Writable<Map<string, MatchEvent[]>> = writable(new Map());

// Match results (Kind 30080) - keyed by match ID
export const matchResults: Writable<Map<string, MatchResult>> = writable(new Map());

// IDs of matches currently in progress
export const liveMatches: Writable<string[]> = writable([]);

// Active match timer states - keyed by match ID
export const matchTimers: Writable<Map<string, {
	elapsed: number; // seconds
	isRunning: boolean;
	startedAt?: number;
}>> = writable(new Map());

// === USER DATA STORES ===

// Match IDs the current user is participating in
export const myMatches: Writable<string[]> = writable([]);

// Notifications
export const notifications: Writable<Notification[]> = writable([]);

// Current view (explore or chat)
export const currentView: Writable<CurrentView> = writable('explore');

// === NIPWORKER PROFILE STORES (mirroring nutscash pattern) ===

// Kind 0 - Player profile metadata
export const playerProfile: Writable<ParsedEvent | undefined> = writable();

// Kind 3 - Following/contacts
export const kind3: Writable<ParsedEvent | undefined> = writable();

// Kind 10002 - Relay list
export const kind10002: Writable<ParsedEvent | undefined> = writable();

// === CHAT STORES ===

// All conversations (DMs and club groups)
export const conversations: Writable<Conversation[]> = writable([]);

// Currently active conversation ID (npub or group-id)
export const activeConversation: Writable<string | null> = writable(null);

// Chat messages cache - keyed by conversation ID
export const chatMessages: Writable<Map<string, ChatMessage[]>> = writable(new Map());

// DM events (Kind 4) - raw events for processing
export const dmEvents: Writable<ParsedEvent[]> = writable([]);

// Group chat events (Kind 1 with 'g' tag)
export const groupEvents: Writable<ParsedEvent[]> = writable([]);

// === DERIVED STORES ===

export const isLoggedIn = derived(pubkey, ($pubkey) => !!$pubkey);

export const unreadNotifications = derived(
	notifications,
	($notifications) => $notifications.filter((n) => !n.read).length
);

// === MATCH STORE HELPERS ===

export function addMatchEvent(matchId: string, event: MatchEvent) {
	matchEvents.update((events) => {
		const current = events.get(matchId) || [];
		// Check for duplicates
		const exists = current.some((e) => e.id === event.id || e.eventId === event.eventId);
		if (exists) return events;
		
		const updated = [...current, event].sort((a, b) => a.minute - b.minute);
		events.set(matchId, updated);
		return events;
	});
}

export function removeMatchEvent(matchId: string, eventId: string) {
	matchEvents.update((events) => {
		const current = events.get(matchId) || [];
		const filtered = current.filter((e) => e.id !== eventId && e.eventId !== eventId);
		events.set(matchId, filtered);
		return events;
	});
}

export function clearMatchEvents(matchId: string) {
	matchEvents.update((events) => {
		events.delete(matchId);
		return events;
	});
}

export function setMatchResult(matchId: string, result: MatchResult) {
	matchResults.update((results) => {
		results.set(matchId, result);
		return results;
	});
}

export function addLiveMatch(matchId: string) {
	liveMatches.update((ids) => {
		if (ids.includes(matchId)) return ids;
		return [...ids, matchId];
	});
}

export function removeLiveMatch(matchId: string) {
	liveMatches.update((ids) => ids.filter((id) => id !== matchId));
}

export function startMatchTimer(matchId: string) {
	matchTimers.update((timers) => {
		const current = timers.get(matchId) || { elapsed: 0, isRunning: false };
		timers.set(matchId, {
			...current,
			isRunning: true,
			startedAt: Date.now()
		});
		return timers;
	});
}

export function pauseMatchTimer(matchId: string) {
	matchTimers.update((timers) => {
		const current = timers.get(matchId);
		if (!current || !current.isRunning) return timers;
		
		const now = Date.now();
		const elapsed = current.startedAt 
			? current.elapsed + Math.floor((now - current.startedAt) / 1000)
			: current.elapsed;
		
		timers.set(matchId, {
			elapsed,
			isRunning: false
		});
		return timers;
	});
}

export function stopMatchTimer(matchId: string) {
	matchTimers.update((timers) => {
		timers.delete(matchId);
		return timers;
	});
}

export function resetMatchTimer(matchId: string) {
	matchTimers.update((timers) => {
		timers.set(matchId, { elapsed: 0, isRunning: false });
		return timers;
	});
}

// === UTILITY FUNCTIONS ===

export function addToFeed(event: ParsedEvent) {
	feed.update((items) => {
		// Check for duplicates
		const exists = items.some((item) => item.id()?.toString() === event.id()?.toString());
		if (exists) return items;
		return [...items, event].sort((a, b) => b.createdAt() - a.createdAt());
	});
}

export function addClub(event: ParsedEvent) {
	clubs.update((items) => {
		const exists = items.some((item) => item.id()?.toString() === event.id()?.toString());
		if (exists) return items;
		return [...items, event].sort((a, b) => b.createdAt() - a.createdAt());
	});
}

export function addMatch(event: ParsedEvent) {
	matches.update((items) => {
		const exists = items.some((item) => item.id()?.toString() === event.id()?.toString());
		if (exists) return items;
		return [...items, event].sort((a, b) => b.createdAt() - a.createdAt());
	});
}

export function addNotification(notification: Notification) {
	notifications.update((items) => [notification, ...items]);
}

export function markNotificationRead(id: string) {
	notifications.update((items) =>
		items.map((n) => (n.id === id ? { ...n, read: true } : n))
	);
}

// === CHAT UTILITY FUNCTIONS ===

export function addConversation(conversation: Conversation) {
	conversations.update((items) => {
		const exists = items.some((item) => item.id === conversation.id);
		if (exists) return items;
		return [...items, conversation];
	});
}

export function updateConversation(id: string, updates: Partial<Conversation>) {
	conversations.update((items) =>
		items.map((item) => (item.id === id ? { ...item, ...updates } : item))
	);
}

export function addChatMessage(conversationId: string, message: ChatMessage) {
	chatMessages.update((map) => {
		const messages = map.get(conversationId) || [];
		// Check for duplicates by event id
		const eventId = message.event.id()?.toString();
		const exists = messages.some((m) => m.event.id()?.toString() === eventId);
		if (exists) return map;
		
		const newMessages = [...messages, message].sort(
			(a, b) => a.event.createdAt() - b.event.createdAt()
		);
		map.set(conversationId, newMessages);
		return map;
	});
	
	// Update last message in conversation
	updateConversation(conversationId, {
		lastMessage: getMessagePreview(message.event),
		lastMessageTime: message.event.createdAt()
	});
}

export function addDmEvent(event: ParsedEvent) {
	dmEvents.update((items) => {
		const eventId = event.id()?.toString();
		const exists = items.some((item) => item.id()?.toString() === eventId);
		if (exists) return items;
		return [...items, event].sort((a, b) => b.createdAt() - a.createdAt());
	});
}

export function addGroupEvent(event: ParsedEvent) {
	groupEvents.update((items) => {
		const eventId = event.id()?.toString();
		const exists = items.some((item) => item.id()?.toString() === eventId);
		if (exists) return items;
		return [...items, event].sort((a, b) => b.createdAt() - a.createdAt());
	});
}

// Helper to get message preview text
function getMessagePreview(event: ParsedEvent): string {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const content = (event as any).content?.();
	return content?.toString?.() || '';
}

// === LOGIN/LOGOUT FUNCTIONS ===

/**
 * Login with an nsec private key
 * Derives the pubkey, stores key in localStorage, and sets up nipworker signer
 */
export async function login(nsec: string): Promise<void> {
	isLoggingIn.set(true);
	
	try {
		let privkey: string;
		let derivedPubkey: string;
		
		// Handle nsec format
		if (nsec.startsWith('nsec1')) {
			const decoded = nip19.decode(nsec);
			if (decoded.type !== 'nsec') {
				throw new Error('Invalid nsec key');
			}
			privkey = bytesToHex(decoded.data as Uint8Array);
		} else if (nsec.match(/^[a-f0-9]{64}$/i)) {
			// Raw hex private key
			privkey = nsec.toLowerCase();
		} else {
			throw new Error('Invalid private key format. Use nsec1... or hex format.');
		}
		
		// Derive pubkey (convert hex to bytes first)
		derivedPubkey = getPublicKey(hexToBytes(privkey));
		
		// Store in localStorage
		localStorage.setItem('pitch_pubkey', derivedPubkey);
		localStorage.setItem('pitch_nsec', nsec);
		
		// Set pubkey store
		pubkey.set(derivedPubkey);
		
		// Initialize nipworker signer
		manager.setSigner('privkey', privkey);
		
	} finally {
		isLoggingIn.set(false);
	}
}

/**
 * Logout - clear all auth data
 */
export function logout(): void {
	// Clear stores
	pubkey.set(null);
	playerProfile.set(undefined);
	kind3.set(undefined);
	kind10002.set(undefined);
	clubs.set([]);
	matches.set([]);
	feed.set([]);
	myMatches.set([]);
	notifications.set([]);
	matchEvents.set(new Map());
	matchResults.set(new Map());
	liveMatches.set([]);
	matchTimers.set(new Map());
	
	// Clear chat stores
	conversations.set([]);
	activeConversation.set(null);
	chatMessages.set(new Map());
	dmEvents.set([]);
	groupEvents.set([]);
	
	// Clear localStorage
	localStorage.removeItem('pitch_pubkey');
	localStorage.removeItem('pitch_nsec');
	
	// Clear nipworker signer
	manager.setSigner('none');
}

/**
 * Initialize auth from localStorage
 * Call from +layout.svelte onMount
 */
export function initAuth(): void {
	const savedPubkey = localStorage.getItem('pitch_pubkey');
	const savedNsec = localStorage.getItem('pitch_nsec');
	
	if (savedPubkey && savedNsec) {
		pubkey.set(savedPubkey);
		
		// Restore nipworker signer
		try {
			let privkey: string;
			if (savedNsec.startsWith('nsec1')) {
				const decoded = nip19.decode(savedNsec);
				if (decoded.type === 'nsec') {
					privkey = bytesToHex(decoded.data as Uint8Array);
					manager.setSigner('privkey', privkey);
				}
			} else if (savedNsec.match(/^[a-f0-9]{64}$/i)) {
				privkey = savedNsec.toLowerCase();
				manager.setSigner('privkey', privkey);
			}
		} catch (e) {
			console.error('Failed to restore signer:', e);
			// Clear invalid auth data
			logout();
		}
	}
}
