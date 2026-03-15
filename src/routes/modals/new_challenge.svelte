<script lang="ts">
	import { getContext } from 'svelte';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import { clubs, pubkey, addMatch } from 'src/stores';
	import { PitchKind, type MatchFormat } from 'src/types';
	import Icon from '@iconify/svelte';
	import { usePublish } from '@candypoets/nipworker/hooks';
	import type { WorkerMessage } from '@candypoets/nipworker';

	let pagerAnimator: PagerAnimator | undefined = getContext('animator');

	// Form state
	let title = '';
	let description = '';
	let challengerClubId = '';
	let challengedClubId = '';
	let startTime = '';
	let duration = 90;
	let format: MatchFormat = '7-a-side';
	let maxPlayers = 14;
	let entryFee: number | undefined = undefined;
	let isSubmitting = false;
	let error = '';

	// Get user's clubs
	$: myClubs = $clubs.filter((c) => c.npub === $pubkey);

	// Calculate default start time (1 hour from now)
	const now = new Date();
	now.setHours(now.getHours() + 1);
	now.setMinutes(0);
	$: defaultStartTime = now.toISOString().slice(0, 16);

	// Available formats
	const formats: { value: MatchFormat; label: string; players: number }[] = [
		{ value: '5-a-side', label: '5-a-side', players: 10 },
		{ value: '7-a-side', label: '7-a-side', players: 14 },
		{ value: '11-a-side', label: '11-a-side', players: 22 },
		{ value: 'custom', label: 'Custom', players: 14 }
	];

	// Update maxPlayers when format changes
	function onFormatChange() {
		const formatConfig = formats.find((f) => f.value === format);
		if (formatConfig && format !== 'custom') {
			maxPlayers = formatConfig.players;
		}
	}

	async function handleSubmit() {
		error = '';

		// Validation
		if (!title.trim()) {
			error = 'Please enter a match title';
			return;
		}
		if (!challengerClubId) {
			error = 'Please select your club';
			return;
		}
		if (!startTime) {
			error = 'Please select a start time';
			return;
		}

		const startTimestamp = Math.floor(new Date(startTime).getTime() / 1000);
		if (startTimestamp < Math.floor(Date.now() / 1000)) {
			error = 'Start time must be in the future';
			return;
		}

		isSubmitting = true;

		// Build event content
		const content = JSON.stringify({
			title: title.trim(),
			description: description.trim() || undefined
		});

		// Build tags
		const tags: string[][] = [
			['d', `match-${Date.now()}`],
			['challenger_club', challengerClubId],
			['start_time', startTimestamp.toString()],
			['duration', duration.toString()],
			['format', format],
			['max_players', maxPlayers.toString()],
			['status', 'open']
		];

		if (challengedClubId) {
			tags.push(['challenged_club', challengedClubId]);
		}

		if (entryFee && entryFee > 0) {
			tags.push(['entry_fee', entryFee.toString()]);
		}

		const eventTemplate = {
			kind: PitchKind.MatchScheduled,
			created_at: Math.floor(Date.now() / 1000),
			content,
			tags
		};

		usePublish(`new_match_${Date.now()}`, eventTemplate, (message: WorkerMessage) => {
			// Handle publish status if needed
			// On success, close modal
			const status = (message as unknown as { relayUrl?: () => string })?.relayUrl?.();
			if (status && isSubmitting) {
				isSubmitting = false;
				pagerAnimator?.goBack();
			}
		});

		// Close modal after short delay (publishing is async)
		setTimeout(() => {
			isSubmitting = false;
			pagerAnimator?.goBack();
		}, 500);
	}
</script>

<div class="flex items-start md:items-center h-screen">
	<div
		class="bg-base-300 md:border border-primary-content bg-opacity-85 rounded-xl px-4 w-feed md:h-auto md:min-h-fit min-h-screen backdrop-blur-sm overflow-y-auto"
	>
		<!-- Header -->
		<div class="md:px-0 pt-safe flex justify-between h-16 items-center">
			<button class="btn btn-ghost btn-sm" on:click={pagerAnimator?.goBack}>
				<Icon icon="mdi:close" class="w-5 h-5" />
			</button>
			<span class="font-bold">New Challenge</span>
			<div class="w-16" />
		</div>

		<!-- Form -->
		<form class="space-y-4 pb-8" on:submit|preventDefault={handleSubmit}>
			{#if error}
				<div class="alert alert-error alert-sm">
					<Icon icon="mdi:alert-circle" class="w-4 h-4" />
					<span class="text-sm">{error}</span>
				</div>
			{/if}

			<!-- Title -->
			<div class="form-control">
				<label class="label" for="title">
					<span class="label-text font-medium">Match Title</span>
				</label>
				<input
					type="text"
					id="title"
					bind:value={title}
					placeholder="e.g., Wildcats vs Eagles"
					class="input input-bordered w-full"
					maxlength="100"
				/>
			</div>

			<!-- Description -->
			<div class="form-control">
				<label class="label" for="description">
					<span class="label-text font-medium">Description (optional)</span>
				</label>
				<textarea
					id="description"
					bind:value={description}
					placeholder="Add any additional details..."
					class="textarea textarea-bordered w-full h-24"
					maxlength="500"
				/>
			</div>

			<!-- Your Club -->
			<div class="form-control">
				<label class="label" for="challengerClub">
					<span class="label-text font-medium">Your Club</span>
				</label>
				<select
					id="challengerClub"
					bind:value={challengerClubId}
					class="select select-bordered w-full"
				>
					<option value="">Select your club</option>
					{#each $clubs as club}
						<option value={club.id}>{club.name}</option>
					{/each}
				</select>
				{#if $clubs.length === 0}
					<p class="text-xs text-base-content/60 mt-1">
						No clubs available. Create a club first.
					</p>
				{/if}
			</div>

			<!-- Opponent Club -->
			<div class="form-control">
				<label class="label" for="challengedClub">
					<span class="label-text font-medium">Opponent Club (optional)</span>
				</label>
				<select
					id="challengedClub"
					bind:value={challengedClubId}
					class="select select-bordered w-full"
				>
					<option value="">Open challenge (anyone can join)</option>
					{#each $clubs as club}
						{#if club.id !== challengerClubId}
							<option value={club.id}>{club.name}</option>
						{/if}
					{/each}
				</select>
			</div>

			<!-- Start Time -->
			<div class="form-control">
				<label class="label" for="startTime">
					<span class="label-text font-medium">Start Time</span>
				</label>
				<input
					type="datetime-local"
					id="startTime"
					bind:value={startTime}
					min={defaultStartTime}
					class="input input-bordered w-full"
				/>
			</div>

			<!-- Format -->
			<div class="form-control">
				<label class="label" for="format">
					<span class="label-text font-medium">Format</span>
				</label>
				<select
					id="format"
					bind:value={format}
					on:change={onFormatChange}
					class="select select-bordered w-full"
				>
					{#each formats as f}
						<option value={f.value}>{f.label}</option>
					{/each}
				</select>
			</div>

			<!-- Duration -->
			<div class="form-control">
				<label class="label" for="duration">
					<span class="label-text font-medium">Duration (minutes)</span>
				</label>
				<input
					type="number"
					id="duration"
					bind:value={duration}
					min="15"
					max="180"
					step="5"
					class="input input-bordered w-full"
				/>
			</div>

			<!-- Max Players -->
			<div class="form-control">
				<label class="label" for="maxPlayers">
					<span class="label-text font-medium">Max Players</span>
				</label>
				<input
					type="number"
					id="maxPlayers"
					bind:value={maxPlayers}
					min="2"
					max="50"
					class="input input-bordered w-full"
				/>
			</div>

			<!-- Entry Fee -->
			<div class="form-control">
				<label class="label" for="entryFee">
					<span class="label-text font-medium">Entry Fee (sats, optional)</span>
				</label>
				<input
					type="number"
					id="entryFee"
					bind:value={entryFee}
					min="0"
					step="1000"
					placeholder="Free"
					class="input input-bordered w-full"
				/>
			</div>

			<!-- Submit -->
			<div class="pt-4">
				<button
					type="submit"
					class="btn btn-primary w-full"
					disabled={isSubmitting}
				>
					{#if isSubmitting}
						<span class="loading loading-spinner loading-sm mr-2" />
						Creating...
					{:else}
						<Icon icon="mdi:soccer" class="w-5 h-5 mr-2" />
						Create Challenge
					{/if}
				</button>
			</div>
		</form>
	</div>
</div>
