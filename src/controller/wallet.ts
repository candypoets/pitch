// Wallet Controller - Cashu wallet logic following nutscash patterns
// NIP-60 (Kind 7375) and NIP-61 (Kind 7374) support

import { CashuMint, CashuWallet, getEncodedToken, getDecodedToken, type Proof, type Token } from '@cashu/cashu-ts';
import { get, writable } from 'svelte/store';
import { normalizeURL } from 'nostr-tools/utils';
import type { ParsedEvent } from '@candypoets/nipworker';
import { asKind7375, asKind7376, fbArray } from '@candypoets/nipworker/utils';
import { useSubscription, usePublish } from '@candypoets/nipworker/hooks';
import { pubkey } from 'src/stores';
import {
	walletProofs,
	walletHistory,
	walletBalance,
	activeMintUrl,
	addHistoryItem as addHistoryItemStore,
	loadWalletFromStorage,
	loadActiveMint,
	type CashuProof,
	type WalletHistoryItem
} from 'src/stores/wallet';
import { DEFAULT_RELAYS } from './nostr';

// === WALLET STATE ===

export const walletLoaded = writable(false);
export const isProcessing = writable(false);
export const processingStatus = writable('');

// Wallet instances by mint URL
const walletInstances = new Map<string, CashuWallet>();

// === PROOF MANAGEMENT ===

export function addProofs(proofs: Proof[], mintUrl: string) {
	const normalizedMint = normalizeMintURL(mintUrl);
	
	walletProofs.update((current) => {
		const existingSecrets = new Set(current.map((p) => p.secret));
		const newProofs = proofs
			.filter((p) => !existingSecrets.has(p.secret))
			.map((p) => ({
				id: p.id,
				amount: p.amount,
				secret: p.secret,
				C: p.C
			}));
		return [...current, ...newProofs];
	});
	
	updateBalance();
	
	// Add to history
	const totalAmount = proofs.reduce((sum, p) => sum + p.amount, 0);
	addHistoryItem({
		id: generateId(),
		type: 'receive',
		amount: totalAmount,
		timestamp: Date.now(),
		description: `Received ${proofs.length} token${proofs.length > 1 ? 's' : ''}`,
		mintUrl: normalizedMint
	});
}

export function removeProofs(proofsToRemove: Proof[]) {
	const secretsToRemove = new Set(proofsToRemove.map((p) => p.secret));
	
	walletProofs.update((current) => 
		current.filter((p) => !secretsToRemove.has(p.secret))
	);
	
	updateBalance();
}

export function updateBalance() {
	const proofs = get(walletProofs);
	const total = proofs.reduce((sum, p) => sum + p.amount, 0);
	walletBalance.set(total);
}

// === WALLET INITIALIZATION ===

export async function getWallet(mintUrl: string): Promise<CashuWallet> {
	const normalizedUrl = normalizeMintURL(mintUrl);
	
	let wallet = walletInstances.get(normalizedUrl);
	if (!wallet) {
		const mint = new CashuMint(normalizedUrl);
		wallet = new CashuWallet(mint);
		walletInstances.set(normalizedUrl, wallet);
	}
	
	return wallet;
}

export function clearWallets() {
	walletInstances.clear();
}

// === TOKEN OPERATIONS ===

export async function receiveToken(tokenString: string): Promise<boolean> {
	isProcessing.set(true);
	processingStatus.set('Receiving token...');
	
	try {
		const token = getDecodedToken(tokenString);
		const mintUrl = token.mint;
		
		if (!mintUrl) {
			throw new Error('Invalid token: no mint URL');
		}
		
		const wallet = await getWallet(mintUrl);
		const currentPubkey = get(pubkey);
		
		if (!currentPubkey) {
			throw new Error('Not logged in');
		}
		
		// Receive the token (redeem to our wallet)
		const receivedProofs = await wallet.receive(token);
		
		// Add the received proofs to our wallet
		addProofs(receivedProofs, mintUrl);
		
		// Set as active mint if not already set
		if (!get(activeMintUrl)) {
			activeMintUrl.set(mintUrl);
			localStorage.setItem('pitch_active_mint', mintUrl);
		}
		
		processingStatus.set('Token received!');
		
		// Publish NIP-60 backup event (fire and forget)
		publishProofsBackup(mintUrl, receivedProofs).catch(console.error);
		
		return true;
	} catch (error) {
		console.error('Failed to receive token:', error);
		processingStatus.set('Error: ' + (error as Error).message);
		return false;
	} finally {
		setTimeout(() => {
			isProcessing.set(false);
			processingStatus.set('');
		}, 2000);
	}
}

export async function sendToken(amount: number, mintUrl: string): Promise<string | null> {
	isProcessing.set(true);
	processingStatus.set('Creating token...');
	
	try {
		const wallet = await getWallet(mintUrl);
		const proofs = get(walletProofs);
		
		// Convert stored proofs to Proof format
		const availableProofs: Proof[] = proofs.map((p) => ({
			id: p.id,
			amount: p.amount,
			secret: p.secret,
			C: p.C
		}));
		
		// Select proofs to send
		const { keep, send: proofsToSend } = wallet.selectProofsToSend(availableProofs, amount, true);
		
		if (!proofsToSend || proofsToSend.length === 0) {
			throw new Error('Insufficient balance');
		}
		
		// Remove spent proofs
		removeProofs(proofsToSend);
		
		// Add kept proofs back
		if (keep && keep.length > 0) {
			addProofs(keep, mintUrl);
		}
		
		// Create token
		const token: Token = {
			mint: mintUrl,
			proofs: proofsToSend,
			unit: 'sat'
		};
		
		const tokenString = getEncodedToken(token);
		
		// Add to history
		addHistoryItem({
			id: generateId(),
			type: 'send',
			amount: amount,
			timestamp: Date.now(),
			description: `Sent ${amount} sats`,
			mintUrl: mintUrl
		});
		
		processingStatus.set('Token created!');
		
		// Publish NIP-60 backup of remaining proofs
		if (keep && keep.length > 0) {
			publishProofsBackup(mintUrl, keep).catch(console.error);
		}
		
		return tokenString;
	} catch (error) {
		console.error('Failed to create token:', error);
		processingStatus.set('Error: ' + (error as Error).message);
		return null;
	} finally {
		setTimeout(() => {
			isProcessing.set(false);
			processingStatus.set('');
		}, 2000);
	}
}

// === HISTORY ===

function addHistoryItem(item: WalletHistoryItem) {
	addHistoryItemStore(item);
	
	// Persist to localStorage
	const key = 'pitch_wallet_history';
	const current = get(walletHistory);
	localStorage.setItem(key, JSON.stringify(current));
}

// === NIP-60 EVENT HANDLING ===

export function subscribeToWalletEvents() {
	const currentPubkey = get(pubkey);
	if (!currentPubkey) return;
	
	// Subscribe to Kind 7375 - Wallet tokens
	useSubscription(
		'wallet_tokens',
		[{ kinds: [7375], authors: [currentPubkey], relays: DEFAULT_RELAYS }],
		handleWalletEvent
	);
	
	// Subscribe to Kind 7376 - Wallet history
	useSubscription(
		'wallet_history',
		[{ kinds: [7376], authors: [currentPubkey], relays: DEFAULT_RELAYS }],
		handleHistoryEvent
	);
}

function handleWalletEvent(message: any) {
	const event = message.event ? message.event() : null;
	if (!event) return;
	
	const parsed = asKind7375(event);
	if (!parsed) return;
	
	// Extract proofs from the event
	const proofs = fbArray(parsed, 'proofs');
	if (!proofs || proofs.length === 0) return;
	
	const mintUrl = parsed.mintUrl?.()?.toString();
	if (!mintUrl) return;
	
	// Convert to our format and add
	const convertedProofs: CashuProof[] = proofs.map((p: any) => ({
		id: p.id?.()?.toString() || '',
		amount: p.amount?.() || 0,
		secret: p.secret?.()?.toString() || '',
		C: p.C?.()?.toString() || ''
	})).filter((p: CashuProof) => p.secret && p.C);
	
	if (convertedProofs.length > 0) {
		addProofs(convertedProofs, mintUrl);
	}
}

function handleHistoryEvent(message: any) {
	const event = message.event ? message.event() : null;
	if (!event) return;
	
	const parsed = asKind7376(event);
	if (!parsed) return;
	
	// Add to history
	const item: WalletHistoryItem = {
		id: event.id?.()?.toString() || generateId(),
		type: 'receive', // Default, could be parsed from tags if available
		amount: 0, // Parse from content if available
		timestamp: event.createdAt?.() || Date.now(),
		description: 'Wallet history event',
		mintUrl: undefined
	};
	
	addHistoryItem(item);
}

export async function publishProofsBackup(mintUrl: string, proofs: Proof[]): Promise<boolean> {
	const currentPubkey = get(pubkey);
	if (!currentPubkey) return false;
	
	try {
		const event = {
			kind: 7375,
			content: '',
			created_at: Math.floor(Date.now() / 1000),
			tags: [
				['u', normalizeMintURL(mintUrl)],
				...proofs.map((p) => ['proof', JSON.stringify({
					id: p.id,
					amount: p.amount,
					secret: p.secret,
					C: p.C
				})])
			]
		};
		
		await new Promise<void>((resolve, reject) => {
			usePublish(event, (result: any) => {
				if (result.error) {
					reject(result.error);
				} else {
					resolve();
				}
			});
		});
		
		return true;
	} catch (error) {
		console.error('Failed to publish wallet backup:', error);
		return false;
	}
}

// === MINT OPERATIONS ===

export async function checkMintInfo(mintUrl: string): Promise<any> {
	try {
		const response = await fetch(`${normalizeMintURL(mintUrl)}/v1/info`);
		if (!response.ok) throw new Error('Failed to fetch mint info');
		return await response.json();
	} catch (error) {
		console.error('Failed to check mint:', error);
		return null;
	}
}

// === UTILITIES ===

export function normalizeMintURL(url: string): string {
	return normalizeURL(url).replace(/\/$/, '');
}

export function generateId(): string {
	return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// === INITIALIZATION ===

export function initWallet() {
	loadWalletFromStorage();
	loadActiveMint();
	subscribeToWalletEvents();
	updateBalance();
	walletLoaded.set(true);
}

export function resetWallet() {
	walletProofs.set([]);
	walletHistory.set([]);
	walletBalance.set(0);
	clearWallets();
	walletLoaded.set(false);
}
