<script lang="ts">
	import Icon from '@iconify/svelte';
	import { getContext, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { 
		walletBalance, 
		walletProofs, 
		walletHistory, 
		formattedBalance,
		hasWallet,
		type WalletHistoryItem
	} from 'src/stores/wallet';
	import { initWallet, isProcessing, processingStatus } from 'src/controller/wallet';
	import { go, goBack } from './modal';

	let animator = getContext('animator');
	let activeTab: 'tokens' | 'history' = 'tokens';

	onMount(() => {
		initWallet();
	});

	function formatDate(timestamp: number): string {
		return new Date(timestamp).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	function getHistoryIcon(type: WalletHistoryItem['type']): string {
		switch (type) {
			case 'receive': return 'mdi:arrow-down-circle';
			case 'send': return 'mdi:arrow-up-circle';
			case 'mint': return 'mdi:plus-circle';
			case 'melt': return 'mdi:lightning-bolt';
			default: return 'mdi:circle';
		}
	}

	function getHistoryColor(type: WalletHistoryItem['type']): string {
		switch (type) {
			case 'receive': return 'text-success';
			case 'send': return 'text-error';
			case 'mint': return 'text-primary';
			case 'melt': return 'text-warning';
			default: return 'text-base-content';
		}
	}

	function openSend() {
		const currentPath = $page.url.pathname;
		goto(`${currentPath}/send_cashu`);
	}

	function openReceive() {
		const currentPath = $page.url.pathname;
		goto(`${currentPath}/receive_cashu`);
	}
</script>

<div class="bg-base-300 bg-opacity-95 h-full flex flex-col">
	<!-- Header -->
	<div class="px-4 pt-safe flex justify-between h-20 items-center border-b border-white/10">
		<button 
			class="p-2 hover:bg-white/10 rounded-lg transition-colors" 
			on:click={() => animator?.goBack?.()}
		>
			<Icon icon="ri:arrow-down-s-line" class="text-2xl" />
		</button>
		<h2 class="text-xl font-bold">Wallet</h2>
		<div class="w-10"></div>
	</div>

	<!-- Balance Display -->
	<div class="px-6 py-8 text-center border-b border-white/5">
		<div class="text-base-content/60 text-sm mb-2 uppercase tracking-wider">Balance</div>
		<div class="flex items-center justify-center gap-2">
			<Icon icon="bitcoin-icons:satoshi-v2-filled" class="text-4xl text-warning" />
			<span class="text-5xl font-bold">{$formattedBalance}</span>
			<span class="text-xl text-base-content/60">sats</span>
		</div>
		{#if $isProcessing}
			<div class="mt-4 text-sm text-primary flex items-center justify-center gap-2">
				<span class="loading loading-spinner loading-xs"></span>
				{$processingStatus}
			</div>
		{/if}
	</div>

	<!-- Action Buttons -->
	<div class="px-6 py-4 grid grid-cols-2 gap-4 border-b border-white/5">
		<button 
			class="btn btn-primary btn-lg gap-2"
			on:click={openReceive}
			disabled={$isProcessing}
		>
			<Icon icon="mdi:arrow-down" class="text-xl" />
			Receive
		</button>
		<button 
			class="btn btn-outline btn-lg gap-2"
			on:click={openSend}
			disabled={$isProcessing || $walletBalance === 0}
		>
			<Icon icon="mdi:arrow-up" class="text-xl" />
			Send
		</button>
	</div>

	<!-- Tabs -->
	<div class="tabs tabs-boxed bg-base-200 m-4">
		<button 
			class="tab flex-1 gap-2"
			class:tab-active={activeTab === 'tokens'}
			on:click={() => activeTab = 'tokens'}
		>
			<Icon icon="mdi:coins" />
			Tokens ({$walletProofs.length})
		</button>
		<button 
			class="tab flex-1 gap-2"
			class:tab-active={activeTab === 'history'}
			on:click={() => activeTab = 'history'}
		>
			<Icon icon="mdi:history" />
			History
		</button>
	</div>

	<!-- Content -->
	<div class="flex-1 overflow-y-auto px-4 pb-4">
		{#if activeTab === 'tokens'}
			{#if $walletProofs.length === 0}
				<div class="text-center py-12 text-base-content/40">
					<Icon icon="mdi:wallet-outline" class="text-6xl mx-auto mb-4 opacity-50" />
					<p class="text-lg mb-2">Your wallet is empty</p>
					<p class="text-sm">Receive Cashu tokens to get started</p>
				</div>
			{:else}
				<div class="space-y-2">
					{#each $walletProofs as proof (proof.secret)}
						<div class="bg-base-200 p-4 rounded-xl flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="w-10 h-10 rounded-full bg-warning/20 flex items-center justify-center">
									<Icon icon="bitcoin-icons:satoshi-v2-filled" class="text-warning text-xl" />
								</div>
								<div>
									<div class="font-semibold">{proof.amount} sats</div>
									<div class="text-xs text-base-content/50 font-mono">
										{proof.secret.slice(0, 16)}...
									</div>
								</div>
							</div>
							<div class="text-xs text-base-content/40">
								ID: {proof.id.slice(0, 8)}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		{:else}
			{#if $walletHistory.length === 0}
				<div class="text-center py-12 text-base-content/40">
					<Icon icon="mdi:history" class="text-6xl mx-auto mb-4 opacity-50" />
					<p class="text-lg">No transactions yet</p>
				</div>
			{:else}
				<div class="space-y-2">
					{#each $walletHistory as item (item.id)}
						<div class="bg-base-200 p-4 rounded-xl">
							<div class="flex items-center justify-between">
								<div class="flex items-center gap-3">
									<Icon 
										icon={getHistoryIcon(item.type)} 
										class="text-2xl {getHistoryColor(item.type)}" 
									/>
									<div>
										<div class="font-semibold capitalize">{item.type}</div>
										{#if item.description}
											<div class="text-xs text-base-content/60">{item.description}</div>
										{/if}
									</div>
								</div>
								<div class="text-right">
									<div class="font-bold {item.type === 'receive' || item.type === 'mint' ? 'text-success' : 'text-error'}">
										{item.type === 'receive' || item.type === 'mint' ? '+' : '-'}{item.amount}
									</div>
									<div class="text-xs text-base-content/40">{formatDate(item.timestamp)}</div>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</div>
