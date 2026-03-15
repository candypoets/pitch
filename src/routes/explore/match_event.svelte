<script lang="ts">
	// Match Event Component - Displays individual match events
	// Shows: goals, cards, substitutions with minute and player info
	import Icon from '@iconify/svelte';
	import type { MatchEvent, MatchEventType } from 'src/types';
	
	export let event: MatchEvent;
	export let showTeam = true;
	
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
			case 'goal': return 'bg-success/20 text-success';
			case 'own_goal': return 'bg-warning/20 text-warning';
			case 'yellow_card': return 'bg-yellow-500/20 text-yellow-600';
			case 'red_card': return 'bg-red-500/20 text-red-600';
			case 'substitution': return 'bg-info/20 text-info';
			default: return 'bg-base-200 text-base-content';
		}
	}
	
	function getEventBorderColor(type: MatchEventType): string {
		switch (type) {
			case 'goal': return 'border-success/30';
			case 'own_goal': return 'border-warning/30';
			case 'yellow_card': return 'border-yellow-500/30';
			case 'red_card': return 'border-red-500/30';
			case 'substitution': return 'border-info/30';
			default: return 'border-base-300';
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
	
	function formatPlayer(npub: string): string {
		if (!npub) return 'Unknown';
		if (npub.startsWith('npub')) {
			return `${npub.slice(0, 12)}...`;
		}
		return `${npub.slice(0, 12)}...`;
	}
	
	function getSubstitutionText(): string {
		if (event.type !== 'substitution' || !event.data) return '';
		const outPlayer = event.data.out as string;
		if (outPlayer) {
			return `${formatPlayer(event.player)} ↔ ${formatPlayer(outPlayer)}`;
		}
		return formatPlayer(event.player);
	}
</script>

<div class="flex items-center gap-3 p-3 bg-base-100 rounded-lg border {getEventBorderColor(event.type)}">
	<!-- Icon -->
	<div class="w-10 h-10 rounded-full flex items-center justify-center {getEventColor(event.type)}">
		<Icon icon={getEventIcon(event.type)} class="text-xl" />
	</div>
	
	<!-- Content -->
	<div class="flex-1 min-w-0">
		<div class="flex items-center gap-2">
			<span class="font-medium text-sm">{getEventLabel(event.type)}</span>
			{#if showTeam}
				<span class="text-xs px-2 py-0.5 rounded bg-base-200">
					{event.team === 'home' ? 'Home' : 'Away'}
				</span>
			{/if}
		</div>
		<div class="text-xs text-base-content/70 truncate">
			{#if event.type === 'substitution'}
				{getSubstitutionText()}
			{:else}
				{formatPlayer(event.player)}
			{/if}
		</div>
	</div>
	
	<!-- Minute -->
	<div class="text-right">
		<div class="text-lg font-bold font-mono">{event.minute}'</div>
		<div class="text-xs text-base-content/40">
			{new Date(event.createdAt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
		</div>
	</div>
</div>
