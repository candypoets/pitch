<script lang="ts">
	// Confirm Attendance Modal - RSVP + payment confirmation
	// Handles: attendance confirmation with optional entry fee payment
	import Icon from '@iconify/svelte';
	import { getContext, onMount } from 'svelte';
	import { page } from '$app/stores';
	import { usePublish, useSubscription } from '@candypoets/nipworker/hooks';
	import type { WorkerMessage } from '@candypoets/nipworker';
	import { asParsedEvent } from '@candypoets/nipworker/utils';
	import type { EventTemplate } from 'nostr-tools';
	
	import { pubkey, myMatches } from 'src/stores';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import type { Match } from 'src/types';
	import { PitchKind } from 'src/types';
	import { go, goBack } from './modal';
	
	const animator = getContext('animator');
	
	// Get match ID from URL path
	$: pathParts = $page.url.pathname.split('/');
	$: matchId = pathParts[pathParts.length - 2] || '';
	
	// Local state
	let match: Match | null = null;
	let isLoading = true;
	let isSubmitting = false;
	let error = '';
	let success = '';
	let hasConfirmed = false;
	let hasPaid = false;
	
	// Subscribe to match details
	let unsubscribe: (() => void) | undefined;
	
	onMount(() => {
		if (matchId) {
			// Subscribe to Kind 30079 event for this match
			unsubscribe = useSubscription(
				`match_detail_${matchId}`,
				[{
					kinds: [PitchKind.MatchScheduled],
					ids: [matchId],
					relays: DEFAULT_RELAYS
				}],
				handleMatchEvent
			);
			
			// Check if user has already confirmed
			checkExistingConfirmation();
		}
		
		return () => {
			unsubscribe?.();
		};
	});
	
	function handleMatchEvent(message: WorkerMessage) {
		const event = asParsedEvent(message);
		if (!event) return;
		
		try {
			const content = JSON.parse(event.content()?.toString() || '{}');
			const tags = parseTags(event);
			
			match = {
				id: event.id()?.toString() || matchId,
				npub: event.pubkey()?.toString() || '',
				title: content.title || 'Untitled Match',
				description: content.description,
				challengerClub: tags.challenger_club,
				challengedClub: tags.challenged_club,
				startTime: parseInt(tags.start_time) || event.createdAt(),
				duration: content.duration || 90,
				format: content.format || '11-a-side',
				maxPlayers: content.maxPlayers || 22,
				entryFee: content.entryFee,
				status: content.status || 'open',
				createdAt: event.createdAt()
			};
			
			isLoading = false;
		} catch (e) {
			console.error('Failed to parse match:', e);
			isLoading = false;
		}
	}
	
	function parseTags(event: ReturnType<typeof asParsedEvent>): Record<string, string> {
		const tags: Record<string, string> = {};
		if (!event) return tags;
		
		try {
			const fbTags = event.tags ? (event.tags as () => unknown)() : null;
			if (!fbTags) return tags;
			
			const tagArray = JSON.parse(JSON.stringify(fbTags));
			if (Array.isArray(tagArray)) {
				tagArray.forEach((tag: string[]) => {
					if (tag.length >= 2) {
						tags[tag[0]] = tag[1];
					}
				});
			}
		} catch (e) {
			console.error('Failed to parse tags:', e);
		}
		
		return tags;
	}
	
	function checkExistingConfirmation() {
		// Check local storage or subscribe to Kind 30091 events
		if (!matchId || !$pubkey) return;
		
		useSubscription(
			`participation_check_${matchId}`,
			[{
				kinds: [PitchKind.PlayerParticipation],
				authors: [$pubkey],
				'#e': [matchId],
				relays: DEFAULT_RELAYS
			}],
			(message: WorkerMessage) => {
				const event = asParsedEvent(message);
				if (event) {
					const content = JSON.parse(event.content()?.toString() || '{}');
					hasConfirmed = content.status === 'confirmed';
					hasPaid = content.paid || false;
				}
			}
		);
	}
	
	async function confirmAttendance() {
		if (!matchId || !$pubkey) return;
		
		isSubmitting = true;
		error = '';
		
		try {
			const template: EventTemplate = {
				kind: PitchKind.PlayerParticipation,
				created_at: Math.floor(Date.now() / 1000),
				content: JSON.stringify({
					status: 'confirmed',
					matchId,
					paid: false,
					timestamp: Date.now()
				}),
				tags: [
					['e', matchId, '', 'root'],
					['status', 'confirmed']
				]
			};
			
			usePublish(`participation_${Date.now()}`, template, (msg: WorkerMessage) => {
				console.log('Participation published:', msg);
			});
			
			// Update local state
			hasConfirmed = true;
			myMatches.update((ids) => [...ids, matchId]);
			
			success = 'Attendance confirmed!';
			
			// Auto-close after success
			setTimeout(() => {
				animator?.goBack?.();
			}, 1500);
			
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to confirm';
		} finally {
			isSubmitting = false;
		}
	}
	
	async function declineAttendance() {
		if (!matchId || !$pubkey) return;
		
		isSubmitting = true;
		
		try {
			const template: EventTemplate = {
				kind: PitchKind.PlayerParticipation,
				created_at: Math.floor(Date.now() / 1000),
				content: JSON.stringify({
					status: 'declined',
					matchId,
					timestamp: Date.now()
				}),
				tags: [
					['e', matchId, '', 'root'],
					['status', 'declined']
				]
			};
			
			usePublish(`participation_decline_${Date.now()}`, template, (msg: WorkerMessage) => {
				console.log('Decline published:', msg);
			});
			
			animator?.goBack?.();
			
		} finally {
			isSubmitting = false;
		}
	}
	
	function openWallet() {
		go('wallet');
	}
	
	function formatSats(sats: number): string {
		return sats.toLocaleString();
	}
	
	function formatDate(timestamp: number): string {
		return new Date(timestamp * 1000).toLocaleString();
	}
</script>

<div class="h-full lg:py-8 pt-4">
	<div class="bg-base-300 md:border border-primary-content lg:rounded-xl h-full flex flex-col">
		<!-- Header -->
		<div class="px-4 pt-safe flex justify-between h-16 items-center border-b border-white/10">
			<button 
				class="p-2 hover:bg-white/10 rounded-lg transition-colors"
				on:click={() => animator?.goBack?.()}
			>
				<Icon icon="ri:arrow-down-s-line" class="text-2xl" />
			</button>
			<h2 class="text-lg font-bold">Confirm Attendance</h2>
			<div class="w-10"></div>
		</div>
		
		<!-- Content -->
		<div class="flex-1 overflow-y-auto p-4">
			{#if isLoading}
				<div class="flex justify-center p-8">
					<span class="loading loading-spinner text-primary"></span>
				</div>
			{:else if !match}
				<div class="text-center p-8 text-error">
					<Icon icon="ri:error-warning-line" class="text-4xl mb-2" />
					<p>Match not found</p>
				</div>
			{:else}
				<!-- Match Info -->
				<div class="card bg-base-200 mb-6">
					<div class="card-body">
						<h3 class="card-title text-xl">{match.title}</h3>
						{#if match.description}
							<p class="text-base-content/70">{match.description}</p>
						{/if}
						
						<div class="divider"></div>
						
						<div class="space-y-2 text-sm">
							<div class="flex items-center gap-2">
								<Icon icon="ri:calendar-line" class="text-base-content/50" />
								<span>{formatDate(match.startTime)}</span>
							</div>
							<div class="flex items-center gap-2">
								<Icon icon="ri:time-line" class="text-base-content/50" />
								<span>{match.duration} minutes</span>
							</div>
							<div class="flex items-center gap-2">
								<Icon icon="ri:team-line" class="text-base-content/50" />
								<span>{match.format}</span>
							</div>
						</div>
					</div>
				</div>
				
				<!-- Entry Fee -->
				{#if match.entryFee}
					<div class="card bg-warning/10 border border-warning/30 mb-6">
						<div class="card-body">
							<h4 class="flex items-center gap-2 font-bold">
								<Icon icon="ri:money-cny-circle-line" />
								Entry Fee Required
							</h4>
							<div class="flex items-baseline gap-1 mt-2">
								<span class="text-3xl font-bold">{formatSats(match.entryFee)}</span>
								<span class="text-base-content/60">sats</span>
							</div>
							
							{#if !hasPaid}
								<button 
									class="btn btn-warning w-full mt-4"
									on:click={openWallet}
								>
									<Icon icon="ri:wallet-3-line" class="mr-2" />
									Pay Entry Fee
								</button>
							{:else}
								<div class="alert alert-success mt-4">
									<Icon icon="ri:check-line" />
									<span>Paid ✓</span>
								</div>
							{/if}
						</div>
					</div>
				{/if}
				
				<!-- Status Messages -->
				{#if success}
					<div class="alert alert-success mb-4">
						<Icon icon="ri:check-line" />
						<span>{success}</span>
					</div>
				{/if}
				
				{#if error}
					<div class="alert alert-error mb-4">
						<Icon icon="ri:error-warning-line" />
						<span>{error}</span>
					</div>
				{/if}
				
				{#if hasConfirmed}
					<div class="alert alert-success mb-4">
						<Icon icon="ri:check-double-line" />
						<span>You have confirmed attendance</span>
					</div>
				{/if}
				
				<!-- Action Buttons -->
				<div class="space-y-3">
					<button 
						class="btn btn-success w-full btn-lg"
						on:click={confirmAttendance}
						disabled={isSubmitting || hasConfirmed}
					>
						{#if isSubmitting}
							<span class="loading loading-spinner loading-sm mr-2"></span>
							Confirming...
						{:else}
							<Icon icon="ri:check-line" class="mr-2" />
							{hasConfirmed ? 'Confirmed' : 'Confirm Attendance'}
						{/if}
					</button>
					
					<button 
						class="btn btn-ghost w-full"
						on:click={declineAttendance}
						disabled={isSubmitting}
					>
						<Icon icon="ri:close-line" class="mr-2" />
						Decline
					</button>
				</div>
				
				<!-- Info -->
				<div class="mt-6 text-center text-sm text-base-content/50">
					<p>Your response will be published as a Nostr event</p>
					<p class="mt-1">Match ID: {matchId.slice(0, 16)}...</p>
				</div>
			{/if}
		</div>
	</div>
</div>
