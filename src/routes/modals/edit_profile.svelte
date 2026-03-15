<script lang="ts">
	import { onMount, getContext } from 'svelte';
	import { usePublish, useSubscription } from '@candypoets/nipworker/hooks';
	import {
		type ParsedEvent,
		type WorkerMessage,
		MessageType,
		ParsedData
	} from '@candypoets/nipworker';
	import {
		asKind0,
		asParsedEvent,
		isConnectionStatus
	} from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import { pubkey, playerProfile } from 'src/stores';
	import { userQuery } from 'src/routes/queries/user';
	import type { PlayerPosition } from 'src/types';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import { goBack } from 'src/routes/explore/modal';
	import type { ConnectionStatus } from '@candypoets/nipworker';

	const animator: PagerAnimator | undefined = getContext('animator');

	// Form fields
	let name = '';
	let displayName = '';
	let about = '';
	let picture = '';
	let position: PlayerPosition | '' = '';
	let foot: 'left' | 'right' | 'both' | '' = '';

	let isSubmitting = false;
	let publishStatus: { [url: string]: ConnectionStatus } = {};
	let unsubscribe: (() => void) | undefined;

	const positions: PlayerPosition[] = [
		'goalkeeper',
		'defender',
		'midfielder',
		'forward',
		'striker',
		'winger'
	];

	const footOptions: Array<'left' | 'right' | 'both'> = ['left', 'right', 'both'];

	onMount(() => {
		// Load existing profile if available
		const currentPubkey = $pubkey;
		if (!currentPubkey) {
			goBack();
			return;
		}

		// Subscribe to get current profile
		unsubscribe = useSubscription(
			'edit-profile-' + currentPubkey,
			userQuery(currentPubkey),
			handleProfileEvent,
			{}
		);

		return () => {
			unsubscribe?.();
		};
	});

	function handleProfileEvent(message: WorkerMessage) {
		const parsed = asParsedEvent(message);
		if (!parsed) return;

		if (parsed.parsedType() === ParsedData.Kind0Parsed) {
			const kind0 = asKind0(parsed);
			if (kind0) {
				try {
					const content = JSON.parse(kind0.content()?.toString() || '{}');
					name = kind0.name()?.toString() || content.name || '';
					displayName = kind0.displayName()?.toString() || content.display_name || content.displayName || '';
					about = kind0.about()?.toString() || content.about || '';
					picture = kind0.picture()?.toString() || content.picture || '';
					position = content.position || '';
					foot = content.foot || '';
				} catch (e) {
					console.error('Failed to parse profile:', e);
				}
				unsubscribe?.();
			}
		}
	}

	async function handleSubmit() {
		if (isSubmitting) return;
		if (!$pubkey) {
			alert('Please login first');
			return;
		}

		isSubmitting = true;
		publishStatus = {};

		// Build Kind 0 content
		const content = JSON.stringify({
			name: name.trim(),
			...(displayName && { display_name: displayName.trim() }),
			...(about && { about: about.trim() }),
			...(picture && { picture: picture.trim() }),
			...(position && { position }),
			...(foot && { foot })
		});

		const template = {
			kind: 0,
			created_at: Math.floor(Date.now() / 1000),
			content,
			tags: []
		};

		usePublish('edit-profile-' + Date.now(), template, (message: WorkerMessage) => {
			const status = isConnectionStatus(message);
			if (status) {
				const relayUrl = status.relayUrl()?.toString();
				if (relayUrl) {
					publishStatus = { ...publishStatus, [relayUrl]: status };
					
					// Check if we have at least one successful publish
					const hasSuccess = Object.values(publishStatus).some(
						(s) => s.status()?.toString() === 'true'
					);
					
					if (hasSuccess) {
						isSubmitting = false;
						// Close modal after a short delay
						setTimeout(() => {
							animator?.goBack();
						}, 500);
					}
				}
			}
		});

		// Timeout after 10 seconds
		setTimeout(() => {
			if (isSubmitting) {
				isSubmitting = false;
			}
		}, 10000);
	}

	function handleCancel() {
		animator?.goBack();
	}
</script>

<div class="h-screen flex items-center justify-center bg-base-100/50 backdrop-blur-sm">
	<div class="w-full max-w-lg bg-base-300 rounded-xl p-6 m-4 shadow-xl">
		<!-- Header -->
		<div class="flex items-center justify-between mb-6">
			<h2 class="text-xl font-bold">Edit Profile</h2>
			<button on:click={handleCancel} class="btn btn-sm btn-ghost btn-circle">
				<Icon icon="mdi:close" class="text-xl" />
			</button>
		</div>

		<!-- Form -->
		<form on:submit|preventDefault={handleSubmit} class="space-y-4">
			<!-- Name -->
			<div class="form-control">
				<label class="label">
					<span class="label-text">Name</span>
				</label>
				<input
					type="text"
					bind:value={name}
					placeholder="Your name"
					class="input input-bordered w-full"
					required
				/>
			</div>

			<!-- Display Name -->
			<div class="form-control">
				<label class="label">
					<span class="label-text">Display Name</span>
				</label>
				<input
					type="text"
					bind:value={displayName}
					placeholder="How you want to be known"
					class="input input-bordered w-full"
				/>
			</div>

			<!-- About -->
			<div class="form-control">
				<label class="label">
					<span class="label-text">About</span>
				</label>
				<textarea
					bind:value={about}
					placeholder="Tell us about yourself"
					class="textarea textarea-bordered w-full h-24 resize-none"
				/>
			</div>

			<!-- Picture URL -->
			<div class="form-control">
				<label class="label">
					<span class="label-text">Profile Picture URL</span>
				</label>
				<input
					type="url"
					bind:value={picture}
					placeholder="https://example.com/avatar.jpg"
					class="input input-bordered w-full"
				/>
			</div>

			<!-- Position -->
			<div class="form-control">
				<label class="label">
					<span class="label-text">Position</span>
				</label>
				<select bind:value={position} class="select select-bordered w-full">
					<option value="">Select position</option>
					{#each positions as pos}
						<option value={pos}>{pos.charAt(0).toUpperCase() + pos.slice(1)}</option>
					{/each}
				</select>
			</div>

			<!-- Preferred Foot -->
			<div class="form-control">
				<label class="label">
					<span class="label-text">Preferred Foot</span>
				</label>
				<select bind:value={foot} class="select select-bordered w-full">
					<option value="">Select foot</option>
					{#each footOptions as f}
						<option value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>
					{/each}
				</select>
			</div>

			<!-- Publishing Status -->
			{#if Object.keys(publishStatus).length > 0}
				<div class="bg-base-200 rounded-lg p-3 mt-4">
					<p class="text-sm font-medium mb-2">Publishing Status:</p>
					<div class="space-y-1">
						{#each Object.entries(publishStatus) as [url, status]}
							<div class="flex items-center gap-2 text-sm">
								<div
									class="w-2 h-2 rounded-full"
									class:bg-success={status.status()?.toString() === 'true'}
									class:bg-error={status.status()?.toString() !== 'true'}
								/>
								<span class="truncate">{new URL(url).hostname}</span>
								<span class="text-xs opacity-60">
									{status.status()?.toString() === 'true' ? 'Published' : 'Failed'}
								</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Actions -->
			<div class="flex gap-3 pt-4">
				<button
					type="button"
					on:click={handleCancel}
					class="btn btn-ghost flex-1"
					disabled={isSubmitting}
				>
					Cancel
				</button>
				<button
					type="submit"
					class="btn btn-primary flex-1"
					disabled={isSubmitting || !name.trim()}
				>
					{#if isSubmitting}
						<span class="loading loading-spinner loading-sm mr-2" />
						Saving...
					{:else}
						<Icon icon="mdi:content-save" class="mr-2" />
						Save Profile
					{/if}
				</button>
			</div>
		</form>
	</div>
</div>
