// Modal helper for explore route

import { goto } from '$app/navigation';
import { page } from '$app/stores';
import { manager } from '@candypoets/nipworker';
import { get } from 'svelte/store';
import { pubkey } from 'src/stores';

// Paths that require login
const pathNeedsLogin = ['post', 'reply', 'repost', 'profile', 'wallet', 'edit_profile'];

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
	if (!get(pubkey) && pathNeedsLogin.some((p) => eventPath.includes(p))) {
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
