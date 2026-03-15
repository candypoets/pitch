// Pitch - Decentralized Soccer Federation Types
// Based on Nostr events with Bitcoin payments

import type { ParsedEvent } from '@candypoets/nipworker';

// === NOSTR EVENT KINDS ===

export enum PitchKind {
	// Standard Nostr kinds (nipworker has parsers)
	Metadata = 0,           // Player profile (Kind 0)
	TextNote = 1,           // Posts, comments (Kind 1)
	Contacts = 3,           // Following lists (Kind 3)
	EncryptedDM = 4,        // Direct messages (Kind 4)
	Repost = 6,             // Reposts (Kind 6)
	Reaction = 7,           // Reactions (Kind 7)
	Comment = 1111,         // NIP-22 comments
	
	// Custom Pitch kinds (generic parsing)
	Club = 30078,           // Club/Team metadata
	MatchScheduled = 30079, // Match challenge/schedule
	MatchResult = 30080,    // Match final result
	PlayerContract = 30082, // Player-Club relationship
	MatchEvent = 30090,     // Live match events (goals, cards)
	PlayerParticipation = 30091, // RSVP/participation
}

// === PLAYER PROFILE (Kind 0 extension) ===

export type PlayerPosition = 
	| 'goalkeeper' 
	| 'defender' 
	| 'midfielder' 
	| 'forward'
	| 'striker'
	| 'winger';

export interface PlayerProfile {
	npub: string;
	name: string;
	displayName?: string;
	picture?: string;
	about?: string;
	position?: PlayerPosition;
	foot?: 'left' | 'right' | 'both';
	rating?: number; // 1-10 skill rating
	clubs: string[]; // Club naddrs the player belongs to
}

// === CLUB (Kind 30078) ===

export type ClubRole = 'captain' | 'player' | 'substitute' | 'manager';

export interface Club {
	id: string; // nip-19 naddr
	identifier?: string; // d tag identifier
	npub: string; // Owner/creator
	name: string;
	description?: string;
	picture?: string;
	location?: Location;
	elo?: number; // Club rating
	createdAt: number;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	rawEvent?: any; // Reference to parsed event
}

export interface ClubMember {
	npub: string;
	role: ClubRole;
	joinedAt: number;
}

export interface PlayerContract {
	clubId: string; // naddr
	playerId: string; // npub
	role: ClubRole;
	joinedAt: number;
}

// === LOCATION ===

export interface Location {
	lat: number;
	lng: number;
	address?: string;
	city?: string;
	country?: string;
}

// === MATCH (Kind 30079, 30080) ===

export type MatchStatus = 
	| 'draft' 
	| 'open' 
	| 'full' 
	| 'confirmed' 
	| 'in_progress' 
	| 'completed' 
	| 'cancelled';

export type MatchFormat = '5-a-side' | '7-a-side' | '11-a-side' | 'custom';

export interface Match {
	id: string; // Event ID
	npub: string; // Creator pubkey
	title: string;
	description?: string;
	challengerClub?: string; // Club naddr
	challengedClub?: string; // Club naddr
	location?: Location;
	startTime: number; // Unix timestamp
	duration: number; // Minutes
	format: MatchFormat;
	maxPlayers: number;
	entryFee?: number; // Sats per player
	status: MatchStatus;
	createdAt: number;
}

export interface MatchPlayer {
	npub: string;
	status: 'confirmed' | 'pending' | 'declined' | 'waitlist';
	joinedAt: number;
	paid?: boolean;
}

// === MATCH EVENTS & RESULTS ===

export type MatchEventType = 'goal' | 'own_goal' | 'yellow_card' | 'red_card' | 'substitution';

export interface MatchEvent {
	id: string;
	matchId: string;
	type: MatchEventType;
	minute: number;
	player: string; // npub
	team: string; // club naddr
	data?: Record<string, unknown>; // Extra data (substitution: {in: npub, out: npub})
	createdAt: number;
	eventId?: string; // Nostr event ID
	pubkey?: string; // Author pubkey
}

export interface MatchResult {
	matchId: string;
	homeScore: number;
	awayScore: number;
	events: MatchEvent[];
	finalized: boolean;
	verifications: string[]; // Pubkeys of captains+ref who verified
	createdAt: number;
	eventId?: string;
}

// Legacy interfaces for backward compatibility
export interface LegacyMatchResult {
	matchId: string;
	challengerScore: number;
	challengedScore: number;
	events: LegacyMatchEvent[];
	confirmedBy: string[]; // Pubkeys that confirmed (captains + referee)
	createdAt: number;
}

export interface LegacyMatchEvent {
	type: MatchEventType;
	minute: number;
	player: string; // npub
	team: string; // Club naddr
	metadata?: Record<string, unknown>;
}

// === NOTIFICATIONS ===

export interface Notification {
	id: string;
	type: 'match_invite' | 'challenge' | 'comment' | 'rsvp' | 'payment';
	title: string;
	message: string;
	createdAt: number;
	read: boolean;
	data?: Record<string, unknown>;
}

// === STORES TYPES ===

export interface FeedItem {
	event: ParsedEvent;
	type: 'post' | 'challenge' | 'result' | 'photo';
}

export type CurrentView = 'explore' | 'chat';

// === MODAL TYPES ===

export type ModalType = 
	| 'login'
	| 'post'
	| 'reply'
	| 'new_challenge'
	| 'new_club'
	| 'match_control'
	| 'confirm_attendance'
	| 'wallet'
	| 'profile'
	| 'club'
	| 'player'
	| 'match'
	| 'theme'
	| 'cmdk';

// === CONTENT PARSING ===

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
		| 'hashtag'
		| 'cashu';
	text: string;
	data?: Record<string, unknown>;
};
