<script lang="ts">
	import { page } from '$app/stores';
	import { onMount, onDestroy, getContext } from 'svelte';
	import { useSubscription } from '@candypoets/nipworker/hooks';
	import type { WorkerMessage } from '@candypoets/nipworker';
	import { asParsedEvent } from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	
	import { pubkey, matchEvents, matchResults, addMatchEvent, setMatchResult, liveMatches } from 'src/stores';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import { go } from 'src/routes/modals/modal';
	import { goBack } from 'src/routes/modals/modal';
	import type { Match, MatchEvent, MatchResult, MatchStatus } from 'src/types';
	import { PitchKind } from 'src/types';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import MatchEventComponent from '../../match_event.svelte';
	
	const pagerAnimator: PagerAnimator | undefined = getContext('animator');
	
	// Get match ID from URL
	$: matchId = $page.params.id;
	
	// Local state
	let match: Match | null = null;
	let isLoading = true;
	let element: HTMLElement;
	
	// Derived stores for this match
	$: events = $matchEvents.get(matchId) || [];
	$: result = $matchResults.get(matchId);
	$: isLive = $liveMatches.includes(matchId);
	
	// Calculate scores from events
	$: homeScore = events.filter(e => e.type === 'goal' && e.team === 'home').length;
	$: awayScore = events.filter(e => e.type === 'goal' && e.team === 'away').length;
	
	// Subscribe to match data
	let unsubscribeMatch: (() => void) | undefined;
	let unsubscribeEvents: (() => void) | undefined;
	let unsubscribeResults: (() => void) | undefined;
	
	onMount(() => {
		if (matchId) {
			// Subscribe to match details (Kind 30079)
			unsubscribeMatch = useSubscription(
				`match_detail_${matchId}`,
				[{
					kinds: [PitchKind.MatchScheduled],
					ids: [matchId],
					relays: DEFAULT_RELAYS
				}],
				handleMatchEvent
			);
			
			// Subscribe to match events (Kind 30090)
			unsubscribeEvents = useSubscription(
				`match_events_${matchId}_detail`,
				[{
					kinds: [PitchKind.MatchEvent],
					'#e': [matchId],
					relays: DEFAULT_RELAYS
				}],
				handleMatchEventUpdate
			);
			
			// Subscribe to match results (Kind 30080)
			unsubscribeResults = useSubscription(
				`match_result_${matchId}`,
				[{
					kinds: [PitchKind.MatchResult],
					'#e': [matchId],
					relays: DEFAULT_RELAYS
				}],
				handleMatchResult
			);
		}
		
		if (pagerAnimator && element) {
			pagerAnimator.registerElement(element);
		}
	});
	
	onDestroy(() => {
		unsubscribeMatch?.();
		unsubscribeEvents?.();
		unsubscribeResults?.();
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
				location: content.location,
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
	
	function handleMatchEventUpdate(message: WorkerMessage) {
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
	
	function handleMatchResult(message: WorkerMessage) {
		const event = asParsedEvent(message);
		if (!event) return;
		
		try {
			const content = JSON.parse(event.content()?.toString() || '{}');
			const tags = parseTags(event);
			
			// Collect all verification pubkeys
			const verifications: string[] = [];
			const verificationTag = tags.verification;
			if (Array.isArray(verificationTag)) {
				verificationTag.forEach((pubkey: string) => {
					if (!verifications.includes(pubkey)) {
						verifications.push(pubkey);
					}
				});
			} else if (typeof verificationTag === 'string') {
				verifications.push(verificationTag);
			}
			
			// Also check content for verifications
			if (content.verifications) {
				content.verifications.forEach((pubkey: string) => {
					if (!verifications.includes(pubkey)) {
						verifications.push(pubkey);
					}
				});
			}
			
			// Parse result from tags or content
			const resultStr = typeof tags.result === 'string' ? tags.result : '';
			const [home, away] = resultStr.split('-').map((s: string) => parseInt(s) || 0);
			
			const result: MatchResult = {
				matchId: matchId!,
				homeScore: content.homeScore ?? home ?? 0,
				awayScore: content.awayScore ?? away ?? 0,
				events: $matchEvents.get(matchId || '') || [],
				finalized: content.finalized || verifications.length >= 3,
				verifications
			};
			
			if (matchId) setMatchResult(matchId, result);
		} catch (e) {
			console.error('Failed to parse match result:', e);
		}
	}
	
	function parseTags(event: ReturnType<typeof asParsedEvent>): Record<string, string | string[]> {
		const tags: Record<string, string | string[]> = {};
		if (!event) return tags;
		
		try {
			const fbTags = event.tags ? (event.tags as () => unknown)() : null;
			if (!fbTags) return tags;
			
			const tagArray = JSON.parse(JSON.stringify(fbTags));
			if (Array.isArray(tagArray)) {
				tagArray.forEach((tag: string[]) => {
					if (tag.length >= 2) {
						const key = tag[0];
						const value = tag[1];
						if (tags[key]) {
							// Handle multiple values for same key
							if (Array.isArray(tags[key])) {
								(tags[key] as string[]).push(value);
							} else {
								tags[key] = [tags[key] as string, value];
							}
						} else {
							tags[key] = value;
						}
					}
				});
			}
		} catch (e) {
			console.error('Failed to parse tags:', e);
		}
		
		return tags;
	}
	
	function openMatchControl() {
		go(`match_control`);
	}
	
	function openConfirmAttendance() {
		go(`confirm_attendance`);
	}
	
	function isCaptainOrReferee(): boolean {
		if (!$pubkey || !match) return false;
		// In a real implementation, check if user is captain of either team or assigned referee
		// For now, allow match creator
		return match.npub === $pubkey;
	}
	
	function canControlMatch(): boolean {
		if (!match) return false;
		return match.status === 'in_progress' && isCaptainOrReferee();
	}
	
	function canConfirmAttendance(): boolean {
		if (!match || !$pubkey) return false;
		return ['open', 'confirmed'].includes(match.status);
	}
	
	function getStatusBadgeClass(status: MatchStatus): string {
		switch (status) {
			case 'in_progress': return 'badge-warning';
			case 'completed': return 'badge-success';
			case 'cancelled': return 'badge-error';
			case 'confirmed': return 'badge-info';
			case 'full': return 'badge-primary';
			default: return 'badge-ghost';
		}
	}
	
	function formatDate(timestamp: number): string {
		return new Date(timestamp * 1000).toLocaleDateString(undefined, {
			weekday: 'short',
			year: 'numeric',
			month: 'short',
			day: 'numeric'
		});
	}
	
	function formatTime(timestamp: number): string {
		return new Date(timestamp * 1000).toLocaleTimeString(undefined, {
			hour: '2-digit',
			minute: '2-digit'
		});
	}
	
	// Touch gesture handling
	let touchStartX = 0;
	let touchStartY = 0;
	let isSwiping = false;
	let isHorizontalGesture = false;
	
	function handleTouchStart(e: TouchEvent) {
		touchStartX = e.touches[0].clientX;
		touchStartY = e.touches[0].clientY;
		isSwiping = false;
		isHorizontalGesture = false;
	}
	
	function handleTouchMove(e: TouchEvent) {
		if (!element || !pagerAnimator) return;
		
		const touchCurrentX = e.touches[0].clientX;
		const touchCurrentY = e.touches[0].clientY;
		const deltaX = touchCurrentX - touchStartX;
		const deltaY = touchCurrentY - touchStartY;
		
		const absDeltaX = Math.abs(deltaX);
		const absDeltaY = Math.abs(deltaY);
		
		if (!isHorizontalGesture && !isSwiping) {
			if (absDeltaX > 5 || absDeltaY > 5) {
				const isMoreHorizontal = absDeltaX > absDeltaY;
				const isRightSwipe = deltaX > 0;
				isHorizontalGesture = isMoreHorizontal && isRightSwipe;
				
				if (!isHorizontalGesture) return;
			} else {
				return;
			}
		}
		
		if (isHorizontalGesture && deltaX > 2) {
			isSwiping = true;
			e.preventDefault();
			e.stopPropagation();
			pagerAnimator.trackSwipeDismiss(deltaX);
		}
	}
	
	function handleTouchEnd(e: TouchEvent) {
		if (!element || !pagerAnimator || !isHorizontalGesture) return;
		
		const touchEndX = e.changedTouches[0].clientX;
		const finalDeltaX = Math.max(0, touchEndX - touchStartX);
		pagerAnimator.trackSwipeDismiss(finalDeltaX, 0);
		
		const containerWidth = element.offsetWidth;
		
		if (isSwiping && finalDeltaX > containerWidth / 3) {
			pagerAnimator.completeSwipeDismiss();
		} else {
			pagerAnimator.cancelSwipeDismiss();
		}
		
		isSwiping = false;
		isHorizontalGesture = false;
	}
</script>

<div
	class="absolute right-0 top-0 h-screen lg:p-2 z-20"
	bind:this={element}
	data-kind="sub"
>
	<div
		class="h-screen lg:rounded-xl overflow-hidden bg-base-100 flex flex-col"
		style="backface-visibility: hidden; -webkit-backface-visibility: hidden;"
		on:touchstart|stopPropagation={handleTouchStart}
		on:touchmove|stopPropagation={handleTouchMove}
		on:touchend|stopPropagation={handleTouchEnd}
	>
		{#if isLoading}
			<div class="flex-1 flex items-center justify-center">
				<span class="loading loading-spinner loading-lg text-primary"></span>
			</div>
		{:else if !match}
			<div class="flex-1 flex flex-col items-center justify-center p-8">
				<Icon icon="ri:error-warning-line" class="text-6xl text-error mb-4" />
				<h2 class="text-xl font-bold mb-2">Match Not Found</h2>
				<p class="text-base-content/60 text-center">The match you're looking for doesn't exist or has been removed.</p>
				<button class="btn btn-primary mt-6" on:click={goBack}>
					Go Back
				</button>
			</div>
		{:else}
			<!-- Header -->
			<div class="bg-base-200 p-4 border-b border-base-300">
				<div class="flex items-center gap-2 mb-4">
					<button class="btn btn-sm btn-ghost" on:click={goBack}>
						<Icon icon="ri:arrow-left-line" />
					</button>
					<span class="badge {getStatusBadgeClass(match.status)}">{match.status}</span>
					{#if isLive}
						<span class="badge badge-error gap-1">
							<span class="w-2 h-2 bg-error-content rounded-full animate-pulse"></span>
							LIVE
						</span>
					{/if}
				</div>
				
				<h1 class="text-2xl font-bold mb-2">{match.title}</h1>
				
				{#if match.description}
					<p class="text-base-content/70 mb-4">{match.description}</p>
				{/if}
				
				<!-- Match Info Grid -->
				<div class="grid grid-cols-2 gap-4 text-sm">
					<div class="flex items-center gap-2">
						<Icon icon="ri:calendar-line" class="text-base-content/50" />
						<span>{formatDate(match.startTime)}</span>
					</div>
					<div class="flex items-center gap-2">
						<Icon icon="ri:time-line" class="text-base-content/50" />
						<span>{formatTime(match.startTime)}</span>
					</div>
					<div class="flex items-center gap-2">
						<Icon icon="ri:time-duration-line" class="text-base-content/50" />
						<span>{match.duration} min</span>
					</div>
					<div class="flex items-center gap-2">
						<Icon icon="ri:team-line" class="text-base-content/50" />
						<span>{match.format}</span>
					</div>
				</div>
				
				{#if match.entryFee}
					<div class="mt-4 flex items-center gap-2 text-sm">
						<Icon icon="ri:money-cny-circle-line" class="text-warning" />
						<span>Entry: {match.entryFee.toLocaleString()} sats</span>
					</div>
				{/if}
			</div>
			
			<!-- Scoreboard -->
			<div class="bg-primary text-primary-content p-6">
				<div class="flex items-center justify-center gap-8">
					<div class="text-center">
						<div class="text-sm opacity-80 mb-1">Home</div>
						<div class="text-6xl font-bold">{homeScore}</div>
					</div>
					<div class="text-4xl opacity-60">-</div>
					<div class="text-center">
						<div class="text-sm opacity-80 mb-1">Away</div>
						<div class="text-6xl font-bold">{awayScore}</div>
					</div>
				</div>
				
				<!-- Verification Status -->
				{#if result}
					<div class="mt-4 text-center text-sm">
						<div class="flex items-center justify-center gap-2">
							<span>Verifications:</span>
							<div class="flex gap-1">
								{#each Array(3) as _, i}
									<div 
										class="w-3 h-3 rounded-full {i < result.verifications.length ? 'bg-success' : 'bg-white/30'}"
									></div>
									{/each}
							</div>
							<span>({result.verifications.length}/3)</span>
						</div>
						{#if result.finalized}
							<div class="badge badge-success mt-2">Finalized</div>
						{/if}
					</div>
				{/if}
			</div>
			
			<!-- Action Buttons -->
			<div class="p-4 bg-base-200 border-b border-base-300">
				<div class="flex gap-2">
					{#if canControlMatch()}
						<button 
							class="btn btn-primary flex-1"
							on:click={openMatchControl}
						>
							<Icon icon="ri:gamepad-line" class="mr-2" />
							Enter Match Control
						</button>
					{/if}
					
					{#if canConfirmAttendance()}
						<button 
							class="btn btn-outline flex-1"
							on:click={openConfirmAttendance}
						>
							<Icon icon="ri:checkbox-circle-line" class="mr-2" />
							RSVP
						</button>
					{/if}
				</div>
			</div>
			
			<!-- Events List -->
			<div class="flex-1 overflow-y-auto p-4">
				<h3 class="font-bold mb-4 flex items-center gap-2">
					<Icon icon="ri:list-check" />
					Match Events
				</h3>
				
				{#if events.length === 0}
					<div class="text-center py-8 text-base-content/40">
						<Icon icon="ri:file-list-3-line" class="text-4xl mb-2 mx-auto" />
						<p>No events recorded yet</p>
					</div>
				{:else}
					<div class="space-y-2">
						{#each [...events].reverse() as event (event.id)}
							<MatchEventComponent {event} />
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
