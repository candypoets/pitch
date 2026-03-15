// Modal System - Copied from nutscash/src/routes/modals/modal.ts

import { goto } from '$app/navigation';
import { page } from '$app/stores';
import { manager } from '@candypoets/nipworker';
import { get } from 'svelte/store';
import { pubkey } from 'src/stores';

// Available modal paths
export const pathOptions = [
	'login',
	'post',
	'reply',
	'profile',
	'wallet',
	'send_cashu',
	'receive_cashu',
	'new_challenge',
	'new_club',
	'match_control',
	'confirm_attendance',
	'newchat',
	'new_dm',
	'theme',
	'cmdk'
];

// Paths that require login
export const pathNeedsLogin = [
	'post',
	'reply',
	'profile',
	'wallet',
	'send_cashu',
	'receive_cashu',
	'new_challenge',
	'new_club',
	'match_control',
	'confirm_attendance',
	'newchat',
	'new_dm'
];

/**
 * Navigate back one level in the URL path
 */
export function goBack() {
	const currentPath = get(page).url.pathname;
	const rootPath = currentPath.split('/')[1];

	const lastSlashIndex = currentPath.lastIndexOf('/');
	manager.cleanup();
	if (lastSlashIndex > 0) {
		const parentPath = currentPath.substring(0, lastSlashIndex);
		goto(parentPath);
	} else {
		goto('/' + rootPath);
	}
}

/**
 * Navigate to root of current section
 */
export function goToRoot() {
	const currentPath = get(page).url.pathname;
	const rootPath = currentPath.split('/')[1];
	manager.cleanup();
	goto('/' + rootPath);
}

/**
 * Open a modal by navigating to it
 * @param eventPath - The modal path to open
 */
export function go(eventPath: string) {
	console.log('go', !get(pubkey), eventPath);
	if (!get(pubkey) && pathNeedsLogin.some((p) => eventPath.includes(p))) {
		console.log('login required');
		eventPath = 'login';
	}

	const currentPath = get(page).url.pathname;

	// Check if the current URL already ends with the path we're trying to navigate to
	if (!currentPath.endsWith(eventPath)) {
		setTimeout(() => {
			manager.cleanup();
		}, 300);
		goto(`${currentPath}/${eventPath}`);
	}
}

/**
 * Navigate to a match detail page
 * @param matchId - The match ID
 */
export function goToMatch(matchId: string) {
	const currentPath = get(page).url.pathname;
	const targetPath = `/explore/match/${matchId}`;
	
	if (!currentPath.includes(targetPath)) {
		manager.cleanup();
		goto(targetPath);
	}
}

/**
 * Open match control modal for a specific match
 * @param matchId - The match ID
 */
export function openMatchControl(matchId: string) {
	goToMatch(matchId);
	// After navigation, open the control modal
	setTimeout(() => {
		go('match_control');
	}, 100);
}

/**
 * Open confirm attendance modal for a specific match
 * @param matchId - The match ID
 */
export function openConfirmAttendance(matchId: string) {
	goToMatch(matchId);
	// After navigation, open the attendance modal
	setTimeout(() => {
		go('confirm_attendance');
	}, 100);
}
