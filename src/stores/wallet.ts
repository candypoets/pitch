// Wallet Stores - NIP-60 Cashu wallet following nutscash patterns

import { writable, derived, type Writable, type Readable } from 'svelte/store';
import type { Proof } from '@cashu/cashu-ts';

// === TYPES ===

export interface CashuProof {
	id: string;
	amount: number;
	secret: string;
	C: string;
}

export interface WalletHistoryItem {
	id: string;
	type: 'receive' | 'send' | 'mint' | 'melt';
	amount: number;
	timestamp: number;
	description?: string;
	mintUrl?: string;
	txid?: string;
}

export interface MintInfo {
	url: string;
	name?: string;
	description?: string;
}

// === WALLET STORES ===

export const walletBalance: Writable<number> = writable(0);
export const walletProofs: Writable<CashuProof[]> = writable([]);
export const walletHistory: Writable<WalletHistoryItem[]> = writable([]);
export const walletMints: Writable<MintInfo[]> = writable([]);
export const activeMintUrl: Writable<string | null> = writable(null);

// === DERIVED STORES ===

export const hasWallet = derived(walletProofs, ($proofs) => $proofs.length > 0);

export const formattedBalance = derived(walletBalance, ($balance) => {
	return $balance.toLocaleString();
});

// === STORE HELPERS ===

export function addProofs(proofs: CashuProof[]) {
	walletProofs.update((current) => {
		const existingIds = new Set(current.map((p) => p.secret));
		const newProofs = proofs.filter((p) => !existingIds.has(p.secret));
		return [...current, ...newProofs];
	});
	updateBalance();
}

export function removeProofs(proofsToRemove: CashuProof[]) {
	const secretsToRemove = new Set(proofsToRemove.map((p) => p.secret));
	walletProofs.update((current) => current.filter((p) => !secretsToRemove.has(p.secret)));
	updateBalance();
}

export function updateBalance() {
	walletProofs.subscribe((proofs) => {
		const total = proofs.reduce((sum, p) => sum + p.amount, 0);
		walletBalance.set(total);
	})();
}

export function addHistoryItem(item: WalletHistoryItem) {
	walletHistory.update((current) => {
		// Check for duplicates
		const exists = current.some((i) => i.id === item.id);
		if (exists) return current;
		return [item, ...current];
	});
}

export function addMint(mint: MintInfo) {
	walletMints.update((current) => {
		const exists = current.some((m) => m.url === mint.url);
		if (exists) return current;
		return [...current, mint];
	});
}

export function setActiveMint(url: string) {
	activeMintUrl.set(url);
	localStorage.setItem('pitch_active_mint', url);
}

export function loadActiveMint() {
	const saved = localStorage.getItem('pitch_active_mint');
	if (saved) {
		activeMintUrl.set(saved);
	}
}

// === LOCAL STORAGE PERSISTENCE ===

const PROOFS_KEY = 'pitch_wallet_proofs';
const HISTORY_KEY = 'pitch_wallet_history';
const MINTS_KEY = 'pitch_wallet_mints';

export function saveWalletToStorage() {
	walletProofs.subscribe((proofs) => {
		localStorage.setItem(PROOFS_KEY, JSON.stringify(proofs));
	})();
	walletHistory.subscribe((history) => {
		localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
	})();
	walletMints.subscribe((mints) => {
		localStorage.setItem(MINTS_KEY, JSON.stringify(mints));
	})();
}

export function loadWalletFromStorage() {
	try {
		const proofsJson = localStorage.getItem(PROOFS_KEY);
		if (proofsJson) {
			const proofs = JSON.parse(proofsJson);
			walletProofs.set(proofs);
		}

		const historyJson = localStorage.getItem(HISTORY_KEY);
		if (historyJson) {
			const history = JSON.parse(historyJson);
			walletHistory.set(history);
		}

		const mintsJson = localStorage.getItem(MINTS_KEY);
		if (mintsJson) {
			const mints = JSON.parse(mintsJson);
			walletMints.set(mints);
		}
	} catch (e) {
		console.error('Failed to load wallet from storage:', e);
	}
}

export function clearWalletStorage() {
	localStorage.removeItem(PROOFS_KEY);
	localStorage.removeItem(HISTORY_KEY);
	localStorage.removeItem(MINTS_KEY);
	localStorage.removeItem('pitch_active_mint');
	walletProofs.set([]);
	walletHistory.set([]);
	walletMints.set([]);
	walletBalance.set(0);
	activeMintUrl.set(null);
}
