<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { getContext } from 'svelte';
	import { useSubscription, usePublish } from '@candypoets/nipworker/hooks';
	import type { RequestObject, WorkerMessage, ParsedEvent } from '@candypoets/nipworker';
	import { isParsedEvent, isConnectionStatus } from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	import { nip19 } from 'nostr-tools';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';
	import { goBack } from 'src/routes/modals/modal';
	import { clubs, addClub, pubkey } from 'src/stores';
	import { DEFAULT_RELAYS } from 'src/controller/nostr';
	import { parseClub, formatLocation, getTagValue } from 'src/lib/nostr';
	import type { Club, ClubMember } from 'src/types';
	import { now } from 'src/lib/period';

	// Get naddr from URL
	$: naddr = $page.params.naddr;

	// Get pager animator from context
	let pagerAnimator: PagerAnimator | undefined = getContext('animator');
	let element: HTMLElement;

	// Club data
	let club: Club | undefined;
	let members: ClubMember[] = [];
	let loading = true;
	let isMember = false;
	let isCaptain = false;
	let joinLoading = false;
	let parsedNaddr: { kind: number; pubkey: string; identifier: string } | null = null;

	// Subscriptions
	let clubSub: (() => void) | undefined;
	let membersSub: (() => void) | undefined;

	// Touch gesture variables (from void page pattern)
	let touchStartX = 0;
	let touchStartY = 0;
	let touchStartTime = 0;
	let isSwiping = false;
	let isHorizontalGesture = false;

	onMount(async () => {
		if (pagerAnimator && element) {
			pagerAnimator.registerElement(element);
		}

		// Parse naddr
		parsedNaddr = parseClubNaddr(naddr);

		// Try to find club in store first
		const existingEvent = $clubs.find((e) => {
			const parsed = parseClub(e as Parameters<typeof parseClub>[0]);
			return parsed?.id === naddr;
		});
		if (existingEvent) {
			club = parseClub(existingEvent as Parameters<typeof parseClub>[0]) || undefined;
			loading = false;
		}

		// Subscribe to club events
		subscribeToClub();

		return () => {
			unsubscribe();
		};
	});

	function unsubscribe() {
		if (clubSub) {
			clubSub();
			clubSub = undefined;
		}
		if (membersSub) {
			membersSub();
			membersSub = undefined;
		}
	}

	function subscribeToClub() {
		if (!parsedNaddr) return;

		// Subscribe to Kind 30078 (club metadata)
		const clubRequests: RequestObject[] = [
			{
				kinds: [30078],
				authors: [parsedNaddr.pubkey],
				'#d': [parsedNaddr.identifier],
				limit: 1,
				relays: DEFAULT_RELAYS
			}
		];

		clubSub = useSubscription(`club_${naddr}`, clubRequests, handleClubEvent, {});

		// Subscribe to Kind 30082 (club memberships)
		const memberRequests: RequestObject[] = [
			{
				kinds: [30082],
				'#a': [`30078:${parsedNaddr.pubkey}:${parsedNaddr.identifier}`],
				relays: DEFAULT_RELAYS
			}
		];

		membersSub = useSubscription(`club_members_${naddr}`, memberRequests, handleMemberEvent, {
			closeOnEose: false
		});

		// Loading timeout
		setTimeout(() => {
			loading = false;
		}, 3000);
	}

	function handleClubEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			addClub(parsed);
			const parsedClub = parseClub(parsed as Parameters<typeof parseClub>[0]);
			if (parsedClub) {
				club = parsedClub;
				loading = false;
			}
		}
	}

	function handleMemberEvent(message: WorkerMessage) {
		const parsed = isParsedEvent(message);
		if (parsed) {
			const member = parseClubMember(parsed);
			if (member) {
				const existingIndex = members.findIndex((m) => m.npub === member.npub);
				if (existingIndex >= 0) {
					members[existingIndex] = member;
				} else {
					members = [...members, member];
				}
				updateMembershipStatus();
			}
		}
	}

	function parseClubMember(event: ParsedEvent): ClubMember | null {
		try {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const e = event as any;
			const content = JSON.parse(e.content?.()?.toString() || '{}');
			const tags = e.tags?.() || [];
			const npub = getTagValue(tags, 'p') || e.pubkey?.()?.toString();

			return {
				npub,
				role: content.role || 'player',
				joinedAt: e.createdAt?.() || now()
			};
		} catch (e) {
			return null;
		}
	}

	function updateMembershipStatus() {
		if (!$pubkey) {
			isMember = false;
			isCaptain = false;
			return;
		}

		const myMembership = members.find((m) => m.npub === $pubkey);
		isMember = !!myMembership;
		isCaptain = myMembership?.role === 'captain' || club?.npub === $pubkey;
	}

	function parseClubNaddr(naddr: string): { kind: number; pubkey: string; identifier: string } | null {
		try {
			const decoded = nip19.decode(naddr);
			if (decoded.type === 'naddr') {
				return decoded.data as { kind: number; pubkey: string; identifier: string };
			}
		} catch (e) {
			console.error('Failed to decode naddr:', e);
		}
		return null;
	}

	function handleJoinLeave() {
		if (!$pubkey || !club || !parsedNaddr) return;

		joinLoading = true;

		if (isMember) {
			// Leave club - publish a delete event (Kind 5)
			const memberEventId = findMembershipEventId();
			const event = {
				kind: 5,
				created_at: now(),
				content: '',
				tags: [['e', memberEventId || '']]
			};

			usePublish(`leave_club_${naddr}`, event, (message) => {
				const status = isConnectionStatus(message);
				if (status && status.status?.()?.toString() === 'true') {
					isMember = false;
					members = members.filter((m) => m.npub !== $pubkey);
				}
				joinLoading = false;
			});
		} else {
			// Join club - publish Kind 30082
			const event = {
				kind: 30082,
				created_at: now(),
				content: JSON.stringify({ role: 'player' }),
				tags: [
					['a', `30078:${parsedNaddr.pubkey}:${parsedNaddr.identifier}`],
					['p', $pubkey]
				]
			};

			usePublish(`join_club_${naddr}`, event, (message) => {
				const status = isConnectionStatus(message);
				if (status && status.status?.()?.toString() === 'true') {
					isMember = true;
					members = [
						...members,
						{
							npub: $pubkey,
							role: 'player',
							joinedAt: now()
						}
					];
				}
				joinLoading = false;
			});
		}

		// Fallback timeout
		setTimeout(() => {
			if (joinLoading) {
				joinLoading = false;
			}
		}, 5000);
	}

	function findMembershipEventId(): string | undefined {
		// This would need to track the actual event ID from the member events
		// For now, return undefined
		return undefined;
	}

	// Touch gesture handlers
	function handleTouchStart(e: TouchEvent) {
		touchStartX = e.touches[0].clientX;
		touchStartY = e.touches[0].clientY;
		touchStartTime = Date.now();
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
		if (!element || !pagerAnimator) return;

		const touchEndX = e.changedTouches[0].clientX;

		if (isHorizontalGesture) {
			const finalDeltaX = Math.max(0, touchEndX - touchStartX);
			pagerAnimator.trackSwipeDismiss(finalDeltaX, 0);
			const touchEndTime = Date.now();
			const deltaX = touchEndX - touchStartX;
			const deltaTime = touchEndTime - touchStartTime;
			const containerWidth = element.offsetWidth;
			const velocity = deltaX / deltaTime;

			const distanceThreshold = deltaX > containerWidth / 3;
			const velocityThreshold = velocity > 0.5 && deltaX > 50;

			if (isSwiping && (distanceThreshold || velocityThreshold)) {
				pagerAnimator.completeSwipeDismiss();
			} else {
				pagerAnimator.cancelSwipeDismiss();
			}
		}

		isSwiping = false;
		isHorizontalGesture = false;
	}

	// Update membership status when pubkey or members change
	$: {
		$pubkey;
		members;
		updateMembershipStatus();
	}

	// Get captain info
	$: captain = members.find((m) => m.role === 'captain') || (club ? { npub: club.npub, role: 'captain', joinedAt: club.createdAt } : undefined);
</script>

<div
	class="absolute right-0 top-0 h-screen lg:p-2 z-20"
	bind:this={element}
	data-kind="sub"
>
	<div
		class="h-screen lg:rounded-xl overflow-hidden lg:px-2 bg-base-100 flex flex-col"
		style="backface-visibility: hidden; -webkit-backface-visibility: hidden;"
		on:touchstart|stopPropagation={handleTouchStart}
		on:touchmove|stopPropagation={handleTouchMove}
		on:touchend|stopPropagation={handleTouchEnd}
	>
		{#if loading && !club}
			<!-- Loading State -->
			<div class="flex-1 flex items-center justify-center">
				<div class="loading loading-spinner loading-lg text-primary" />
			</div>
		{:else if !club}
			<!-- Not Found State -->
			<div class="flex-1 flex flex-col items-center justify-center p-4">
				<Icon icon="mdi:shield-off" class="text-6xl text-base-content/20 mb-4" />
				<h2 class="text-xl font-bold mb-2">Club Not Found</h2>
				<p class="text-base-content/60 text-center">The club you're looking for doesn't exist or couldn't be loaded.</p>
				<button class="btn btn-primary mt-4" on:click={() => goBack()}>
					Go Back
				</button>
			</div>
		{:else}
			<!-- Club Content -->
			<div class="flex-1 overflow-y-auto">
				<!-- Header with Back Button -->
				<div class="sticky top-0 z-10 bg-base-100/90 backdrop-blur px-4 py-3 flex items-center gap-3">
					<button class="btn btn-sm btn-ghost" on:click={goBack}>
						<Icon icon="mdi:arrow-left" class="text-lg" />
					</button>
					<span class="flex-1 truncate font-medium">{club.name}</span>
					{#if isCaptain}
						<span class="badge badge-primary badge-sm">
							<Icon icon="mdi:crown" class="text-xs mr-1" />
							Captain
						</span>
					{/if}
				</div>

				<!-- Club Banner -->
				<div class="relative h-48 bg-gradient-to-br from-primary/20 to-secondary/20">
					{#if club.picture}
						<img
							src={club.picture}
							alt={club.name}
							class="w-full h-full object-cover"
						/>
					{:else}
						<div class="w-full h-full flex items-center justify-center">
							<Icon icon="mdi:shield-account" class="text-8xl text-base-content/20" />
						</div>
					{/if}
				</div>

				<!-- Club Info -->
				<div class="px-4 py-6">
					<div class="flex items-start justify-between gap-4">
						<div class="flex-1">
							<h1 class="text-2xl font-bold">{club.name}</h1>
							{#if club.location}
								<p class="text-base-content/60 flex items-center gap-1 mt-1">
									<Icon icon="mdi:map-marker" />
									{formatLocation(club.location)}
								</p>
							{/if}
						</div>
						<div class="text-right">
							<div class="text-2xl font-bold text-primary">{club.elo || 1000}</div>
							<div class="text-xs text-base-content/50">ELO Rating</div>
						</div>
					</div>

					{#if club.description}
						<p class="mt-4 text-base-content/80 whitespace-pre-wrap">{club.description}</p>
					{/if}

					<!-- Join/Leave Button -->
					{#if $pubkey}
						<div class="mt-6">
							<button
								class="btn w-full {isMember ? 'btn-outline btn-error' : 'btn-primary'}"
								on:click={handleJoinLeave}
								disabled={joinLoading}
							>
								{#if joinLoading}
									<span class="loading loading-spinner loading-sm" />
								{:else if isMember}
									<Icon icon="mdi:exit-to-app" class="mr-2" />
									Leave Club
								{:else}
									<Icon icon="mdi:account-plus" class="mr-2" />
									Join Club
								{/if}
							</button>
						</div>
					{/if}
				</div>

				<!-- Members Section -->
				<div class="px-4 pb-8">
					<div class="flex items-center justify-between mb-4">
						<h2 class="text-lg font-semibold flex items-center gap-2">
							<Icon icon="mdi:account-group" />
							Members
							<span class="badge badge-sm">{members.length}</span>
						</h2>
					</div>

					{#if members.length === 0}
						<div class="text-center py-8 bg-base-200 rounded-lg">
							<Icon icon="mdi:account-off" class="text-4xl text-base-content/20 mx-auto mb-2" />
							<p class="text-base-content/60">No members yet</p>
							{#if $pubkey}
								<p class="text-sm text-base-content/40 mt-1">Be the first to join!</p>
							{/if}
						</div>
					{:else}
						<div class="space-y-2">
							{#each members.sort((a, b) => (a.role === 'captain' ? -1 : 1)) as member (member.npub)}
								<div class="flex items-center gap-3 p-3 bg-base-200 rounded-lg">
									<div class="avatar">
										<div class="w-10 h-10 rounded-full bg-base-300">
											<Icon icon="mdi:account" class="w-full h-full p-2 text-base-content/50" />
										</div>
									</div>
									<div class="flex-1 min-w-0">
										<p class="font-medium truncate">
											{member.npub.slice(0, 12)}...
										</p>
										<p class="text-xs text-base-content/50">
											Joined {new Date(member.joinedAt * 1000).toLocaleDateString()}
										</p>
									</div>
									{#if member.role === 'captain'}
										<span class="badge badge-primary badge-sm">
											<Icon icon="mdi:crown" class="text-xs mr-1" />
											Captain
										</span>
									{:else}
										<span class="badge badge-ghost badge-sm">
											{member.role}
										</span>
									{/if}
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</div>
