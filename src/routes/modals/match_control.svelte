<script lang="ts">
	// Match Control Modal - Real-time match officiating
	// Handles: goals, cards, substitutions, timer, and result finalization
	import Icon from '@iconify/svelte';
	import { getContext, onMount, onDestroy } from 'svelte';
	import { page } from '$app/stores';
	import { usePublish, useSubscription } from '@candypoets/nipworker/hooks';
	import type { WorkerMessage } from '@candypoets/nipworker';
	import { asParsedEvent } from '@candypoets/nipworker/utils';
	import type { EventTemplate } from 'nostr-tools';
	
	import { pubkey, matchEvents, matchResults, matchTimers, addMatchEvent, setMatchResult, startMatchTimer, pauseMatchTimer, resetMatchTimer } from 'src/stores';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import type { MatchEvent, MatchEventType, MatchResult } from 'src/types';
	import { PitchKind } from 'src/types';
	import { goBack } from './modal';
	
	const animator = getContext('animator');
	
	// Get match ID from URL path
	$: pathParts = $page.url.pathname.split('/');
	$: matchId = pathParts[pathParts.length - 2] || '';
	
	// Local state
	let selectedTeam: 'home' | 'away' = 'home';
	let showEventModal = false;
	let pendingEventType: MatchEventType | null = null;
	let selectedPlayer = '';
	let substitutionOut = '';
	let isSubmitting = false;
	let error = '';
	let timerInterval: ReturnType<typeof setInterval> | null = null;
	
	// Derived stores for this match
	$: events = $matchEvents.get(matchId) || [];
	$: result = $matchResults.get(matchId);
	$: timer = $matchTimers.get(matchId) || { elapsed: 0, isRunning: false };
	$: currentMinute = Math.floor(timer.elapsed / 60);
	
	// Calculate scores from events
	$: homeScore = events.filter(e => e.type === 'goal' && e.team === 'home').length;
	$: awayScore = events.filter(e => e.type === 'goal' && e.team === 'away').length;
	
	// Timer display
	$: minutes = Math.floor(timer.elapsed / 60).toString().padStart(2, '0');
	$: seconds = (timer.elapsed % 60).toString().padStart(2, '0');
	
	// Subscribe to match events
	let unsubscribe: (() => void) | undefined;
	
	onMount(() => {
		if (matchId) {
			// Subscribe to Kind 30090 events for this match
			unsubscribe = useSubscription(
				`match_events_${matchId}`,
				[{
					kinds: [PitchKind.MatchEvent],
					'#e': [matchId],
					relays: DEFAULT_RELAYS
				}],
				handleMatchEvent
			);
			
			// Start timer update interval
			timerInterval = setInterval(updateTimer, 1000);
		}
	});
	
	onDestroy(() => {
		unsubscribe?.();
		if (timerInterval) clearInterval(timerInterval);
	});
	
	function updateTimer() {
		matchTimers.update((timers) => {
			const current = timers.get(matchId);
			if (current?.isRunning && current.startedAt) {
				const now = Date.now();
				const additionalSeconds = Math.floor((now - current.startedAt) / 1000);
				timers.set(matchId, {
					...current,
					elapsed: current.elapsed + additionalSeconds,
					startedAt: now
				});
			}
			return timers;
		});
	}
	
	function handleMatchEvent(message: WorkerMessage) {
		const event = asParsedEvent(message);
		if (!event) return;
		
		try {
			const content = JSON.parse(event.content()?.toString() || '{}');
			const tags = parseTags(event);
			
			const matchEvent: MatchEvent = {
				id: Math.random().toString(36).substring(2, 15),
				matchId,
				type: content.type || tags.type,
				minute: content.minute || parseInt(tags.minute) || 0,
				player: content.player || tags.player,
				team: content.team || tags.team,
				data: content.data,
				createdAt: event.createdAt(),
				eventId: event.id()?.toString(),
				pubkey: event.pubkey()?.toString()
			};
			
			addMatchEvent(matchId, matchEvent);
		} catch (e) {
			console.error('Failed to parse match event:', e);
		}
	}
	
	function parseTags(event: ReturnType<typeof asParsedEvent>): Record<string, string> {
		const tags: Record<string, string> = {};
		if (!event) return tags;
		
		// Access tags through the FlatBuffer
		const fbTags = event.tags ? (event.tags as () => unknown)() : null;
		if (!fbTags) return tags;
		
		// Parse tag array
		try {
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
	
	function toggleTimer() {
		if (timer.isRunning) {
			pauseMatchTimer(matchId);
		} else {
			startMatchTimer(matchId);
		}
	}
	
	function resetTimer() {
		resetMatchTimer(matchId);
	}
	
	function openEventModal(type: MatchEventType) {
		pendingEventType = type;
		selectedPlayer = '';
		substitutionOut = '';
		showEventModal = true;
	}
	
	function closeEventModal() {
		showEventModal = false;
		pendingEventType = null;
		selectedPlayer = '';
		substitutionOut = '';
	}
	
	async function submitEvent() {
		if (!pendingEventType || !selectedPlayer || !$pubkey) return;
		
		isSubmitting = true;
		error = '';
		
		try {
			const eventData: MatchEvent = {
				id: Math.random().toString(36).substring(2, 15),
				matchId,
				type: pendingEventType,
				minute: currentMinute,
				player: selectedPlayer,
				team: selectedTeam,
				data: pendingEventType === 'substitution' 
					? { in: selectedPlayer, out: substitutionOut }
					: undefined,
				createdAt: Math.floor(Date.now() / 1000)
			};
			
			// Build Nostr event (Kind 30090)
			const template: EventTemplate = {
				kind: PitchKind.MatchEvent,
				created_at: Math.floor(Date.now() / 1000),
				content: JSON.stringify({
					type: eventData.type,
					minute: eventData.minute,
					player: eventData.player,
					data: eventData.data
				}),
				tags: [
					['e', matchId, '', 'root'],
					['type', eventData.type],
					['player', eventData.player],
					['team', eventData.team],
					['minute', eventData.minute.toString()]
				]
			};
			
			// Publish event
			usePublish(`match_event_${Date.now()}`, template, (msg: WorkerMessage) => {
				console.log('Event published:', msg);
			});
			
			// Add to local store
			addMatchEvent(matchId, eventData);
			
			closeEventModal();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to submit event';
		} finally {
			isSubmitting = false;
		}
	}
	
	async function finalizeMatch() {
		if (!$pubkey) return;
		
		isSubmitting = true;
		
		try {
			// Build match result (Kind 30080)
			const result: MatchResult = {
				matchId,
				homeScore,
				awayScore,
				events,
				finalized: false,
				verifications: [$pubkey],
				createdAt: Math.floor(Date.now() / 1000)
			};
			
			const template: EventTemplate = {
				kind: PitchKind.MatchResult,
				created_at: Math.floor(Date.now() / 1000),
				content: JSON.stringify({
					homeScore,
					awayScore,
					finalized: false
				}),
				tags: [
					['e', matchId, '', 'root'],
					['result', `${homeScore}-${awayScore}`],
					['verification', $pubkey]
				]
			};
			
			usePublish(`match_result_${Date.now()}`, template, (msg: WorkerMessage) => {
				console.log('Result published:', msg);
			});
			
			setMatchResult(matchId, result);
			
			// Stop timer
			pauseMatchTimer(matchId);
		} finally {
			isSubmitting = false;
		}
	}
	
	function getEventIcon(type: MatchEventType): string {
		switch (type) {
			case 'goal': return 'mdi:soccer';
			case 'own_goal': return 'mdi:soccer-off';
			case 'yellow_card': return 'mdi:cards';
			case 'red_card': return 'mdi:cards-diamond';
			case 'substitution': return 'mdi:swap-horizontal';
			default: return 'mdi:help-circle';
		}
	}
	
	function getEventColor(type: MatchEventType): string {
		switch (type) {
			case 'goal': return 'text-success';
			case 'own_goal': return 'text-warning';
			case 'yellow_card': return 'text-warning';
			case 'red_card': return 'text-error';
			case 'substitution': return 'text-info';
			default: return 'text-base-content';
		}
	}
	
	function getEventLabel(type: MatchEventType): string {
		switch (type) {
			case 'goal': return 'Goal';
			case 'own_goal': return 'Own Goal';
			case 'yellow_card': return 'Yellow Card';
			case 'red_card': return 'Red Card';
			case 'substitution': return 'Substitution';
			default: return type;
		}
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
			<h2 class="text-lg font-bold">Match Control</h2>
			<div class="w-10"></div>
		</div>
		
		<!-- Scoreboard -->
		<div class="p-4 bg-base-200">
			<div class="flex items-center justify-center gap-8">
				<div class="text-center" class:opacity-50={selectedTeam === 'away'}>
					<div class="text-sm text-base-content/60 mb-1">Home</div>
					<div class="text-5xl font-bold">{homeScore}</div>
				</div>
				<div class="text-2xl text-base-content/40">-</div>
				<div class="text-center" class:opacity-50={selectedTeam === 'home'}>
					<div class="text-sm text-base-content/60 mb-1">Away</div>
					<div class="text-5xl font-bold">{awayScore}</div>
				</div>
			</div>
			
			<!-- Timer -->
			<div class="text-center mt-4">
				<div class="text-4xl font-mono font-bold">{minutes}:{seconds}</div>
				<div class="flex justify-center gap-2 mt-2">
					<button 
						class="btn btn-sm {timer.isRunning ? 'btn-warning' : 'btn-success'}"
						on:click={toggleTimer}
					>
						<Icon icon={timer.isRunning ? 'ri:pause-line' : 'ri:play-line'} class="mr-1" />
						{timer.isRunning ? 'Pause' : 'Start'}
					</button>
					<button 
						class="btn btn-sm btn-ghost"
						on:click={resetTimer}
					>
						<Icon icon="ri:restart-line" class="mr-1" />
						Reset
					</button>
				</div>
			</div>
		</div>
		
		<!-- Team Selector -->
		<div class="px-4 py-2 border-b border-white/10">
			<div class="flex gap-2">
				<button 
					class="btn btn-sm flex-1 {selectedTeam === 'home' ? 'btn-primary' : 'btn-ghost'}"
					on:click={() => selectedTeam = 'home'}
				>
					Home Team
				</button>
				<button 
					class="btn btn-sm flex-1 {selectedTeam === 'away' ? 'btn-primary' : 'btn-ghost'}"
					on:click={() => selectedTeam = 'away'}
				>
					Away Team
				</button>
			</div>
		</div>
		
		<!-- Event Buttons -->
		<div class="p-4 grid grid-cols-2 gap-3">
			<button 
				class="btn btn-lg btn-success"
				on:click={() => openEventModal('goal')}
				disabled={!timer.isRunning}
			>
				<Icon icon="mdi:soccer" class="text-xl mr-2" />
				Goal
			</button>
			<button 
				class="btn btn-lg btn-warning"
				on:click={() => openEventModal('yellow_card')}
				disabled={!timer.isRunning}
			>
				<Icon icon="mdi:cards" class="text-xl mr-2" />
				Yellow Card
			</button>
			<button 
				class="btn btn-lg btn-error"
				on:click={() => openEventModal('red_card')}
				disabled={!timer.isRunning}
			>
				<Icon icon="mdi:cards-diamond" class="text-xl mr-2" />
				Red Card
			</button>
			<button 
				class="btn btn-lg btn-info"
				on:click={() => openEventModal('substitution')}
				disabled={!timer.isRunning}
			>
				<Icon icon="mdi:swap-horizontal" class="text-xl mr-2" />
				Substitution
			</button>
		</div>
		
		<!-- Events List -->
		<div class="flex-1 overflow-y-auto px-4">
			<h3 class="font-bold mb-2 text-sm text-base-content/60">Match Events</h3>
			{#if events.length === 0}
				<p class="text-center text-base-content/40 py-8">No events yet</p>
			{:else}
				<div class="space-y-2">
					{#each [...events].reverse() as event}
						<div class="flex items-center gap-3 p-3 bg-base-100 rounded-lg">
							<Icon 
								icon={getEventIcon(event.type)} 
								class="text-2xl {getEventColor(event.type)}"
							/>
							<div class="flex-1">
								<div class="font-medium">{getEventLabel(event.type)}</div>
								<div class="text-xs text-base-content/60">
									{event.minute}' • {event.player.slice(0, 12)}...
								</div>
							</div>
							<div class="text-xs px-2 py-1 rounded bg-base-200">
								{event.team === 'home' ? 'H' : 'A'}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
		
		<!-- Finalize Button -->
		<div class="p-4 border-t border-white/10">
			<button 
				class="btn btn-primary w-full"
				on:click={finalizeMatch}
				disabled={isSubmitting || events.length === 0}
			>
				{#if isSubmitting}
					<span class="loading loading-spinner loading-sm mr-2"></span>
					Submitting...
				{:else}
					<Icon icon="mdi:check-circle" class="mr-2" />
					Finalize Result
				{/if}
			</button>
			{#if result}
				<div class="text-center text-sm text-success mt-2">
					✓ Result submitted ({result.verifications.length}/3 verifications)
				</div>
			{/if}
		</div>
	</div>
</div>

<!-- Event Modal -->
{#if showEventModal}
	<div class="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
		<div class="bg-base-300 rounded-xl p-6 w-full max-w-sm">
			<h3 class="text-lg font-bold mb-4">
				Record {getEventLabel(pendingEventType!)}
			</h3>
			
			<div class="space-y-4">
				<div>
					<label class="label text-sm">Minute</label>
					<input 
						type="number"
						class="input input-bordered w-full"
						value={currentMinute}
						disabled
					/>
				</div>
				
				<div>
					<label class="label text-sm">Player (npub)</label>
					<input 
						type="text"
						class="input input-bordered w-full"
						placeholder="npub1..."
						bind:value={selectedPlayer}
					/>
				</div>
				
				{#if pendingEventType === 'substitution'}
					<div>
						<label class="label text-sm">Player Out (npub)</label>
						<input 
							type="text"
							class="input input-bordered w-full"
							placeholder="npub1..."
							bind:value={substitutionOut}
						/>
					</div>
				{/if}
				
				{#if error}
					<div class="text-error text-sm">{error}</div>
				{/if}
			</div>
			
			<div class="flex gap-2 mt-6">
				<button 
					class="btn btn-ghost flex-1"
					on:click={closeEventModal}
					disabled={isSubmitting}
				>
					Cancel
				</button>
				<button 
					class="btn btn-primary flex-1"
					on:click={submitEvent}
					disabled={!selectedPlayer || isSubmitting}
				>
					{#if isSubmitting}
						<span class="loading loading-spinner loading-sm"></span>
					{:else}
						Confirm
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
