<script lang="ts">
	import Icon from '@iconify/svelte';
	import type { Match, Club } from 'src/types';
	import { clubs } from 'src/stores';
	import { go } from 'src/routes/modals/modal';

	export let match: Match;

	// Get clubs from store
	$: challengerClub = match.challengerClub
		? $clubs.find((c) => c.id === match.challengerClub)
		: undefined;
	$: challengedClub = match.challengedClub
		? $clubs.find((c) => c.id === match.challengedClub)
		: undefined;

	// Format date/time
	$: startDate = match.startTime ? new Date(match.startTime * 1000) : null;
	$: timeStr = startDate?.toLocaleTimeString('en-US', {
		hour: 'numeric',
		minute: '2-digit'
	});
	$: dateStr = startDate?.toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric'
	});

	// Check if match is today
	$: isToday = startDate
		? new Date().toDateString() === startDate.toDateString()
		: false;

	function openMatch() {
		go(`match/${match.id}`);
	}

	// Status badge color
	$: statusColor = {
		draft: 'badge-ghost',
		open: 'badge-success',
		full: 'badge-warning',
		confirmed: 'badge-primary',
		in_progress: 'badge-info',
		completed: 'badge-neutral',
		cancelled: 'badge-error'
	}[match.status];

	// Format display
	$: formatDisplay = {
		'5-a-side': '5v5',
		'7-a-side': '7v7',
		'11-a-side': '11v11',
		custom: 'Custom'
	}[match.format];
</script>

<div
	class="card bg-base-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer overflow-hidden"
	on:click={openMatch}
>
	<div class="card-body p-4">
		<!-- Header: Title & Status -->
		<div class="flex justify-between items-start mb-3">
			<div class="flex-1 min-w-0">
				<h3 class="font-bold text-lg truncate">{match.title}</h3>
				<p class="text-sm text-base-content/60">
					{isToday ? 'Today' : dateStr} at {timeStr}
				</p>
			</div>
			<span class="badge {statusColor} badge-sm shrink-0 ml-2 capitalize">
				{match.status.replace('_', ' ')}
			</span>
		</div>

		<!-- Teams -->
		<div class="flex items-center justify-between py-3 bg-base-300/50 rounded-lg px-4 mb-3">
			<div class="flex items-center gap-2 flex-1">
				{#if challengerClub}
					{#if challengerClub.picture}
						<img
							src={challengerClub.picture}
							alt={challengerClub.name}
							class="w-8 h-8 rounded-full object-cover"
						/>
					{:else}
						<div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-content text-sm font-bold">
							{challengerClub.name.slice(0, 2).toUpperCase()}
						</div>
					{/if}
					<span class="font-medium truncate">{challengerClub.name}</span>
				{:else}
					<div class="w-8 h-8 rounded-full bg-base-300 flex items-center justify-center">
						<Icon icon="mdi:account-group" class="w-4 h-4" />
					</div>
					<span class="text-base-content/60">TBD</span>
				{/if}
			</div>

			<span class="text-lg font-bold text-base-content/40 px-3">VS</span>

			<div class="flex items-center gap-2 flex-1 justify-end">
				{#if challengedClub}
					<span class="font-medium truncate">{challengedClub.name}</span>
					{#if challengedClub.picture}
						<img
							src={challengedClub.picture}
							alt={challengedClub.name}
							class="w-8 h-8 rounded-full object-cover"
						/>
					{:else}
						<div class="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-secondary-content text-sm font-bold">
							{challengedClub.name.slice(0, 2).toUpperCase()}
						</div>
					{/if}
				{:else}
					<span class="text-base-content/60">Open challenge</span>
					<div class="w-8 h-8 rounded-full bg-base-300 flex items-center justify-center">
						<Icon icon="mdi:help" class="w-4 h-4" />
					</div>
				{/if}
			</div>
		</div>

		<!-- Footer: Format & Entry Fee -->
		<div class="flex items-center justify-between text-sm">
			<div class="flex items-center gap-3 text-base-content/60">
				<span class="flex items-center gap-1">
					<Icon icon="mdi:soccer" class="w-4 h-4" />
					{formatDisplay}
				</span>
				{#if match.duration}
					<span class="flex items-center gap-1">
						<Icon icon="mdi:clock-outline" class="w-4 h-4" />
						{match.duration} min
					</span>
				{/if}
			</div>

			{#if match.entryFee}
				<div class="flex items-center gap-1 text-warning font-medium">
					<Icon icon="mdi:lightning-bolt" class="w-4 h-4" />
					{match.entryFee.toLocaleString()} sats
				</div>
			{:else}
				<div class="text-success text-xs">Free</div>
			{/if}
		</div>
	</div>
</div>
