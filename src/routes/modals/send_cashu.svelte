<script lang="ts">
	import Icon from '@iconify/svelte';
	import { getContext, tick } from 'svelte';
	import { get } from 'svelte/store';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { walletBalance, walletProofs, activeMintUrl } from 'src/stores/wallet';
	import { sendToken, isProcessing, processingStatus, getWallet, normalizeMintURL } from 'src/controller/wallet';
	import type { Proof } from '@cashu/cashu-ts';

	let animator = getContext('animator');
	
	let amount = '';
	let generatedToken: string | null = null;
	let copied = false;
	let error = '';
	let selectedMint: string = '';
	let availableProofs: Proof[] = [];

	$: selectedMint = $activeMintUrl || '';
	
	// Get proofs grouped by mint
	$: proofsByMint = $walletProofs.reduce((acc, proof) => {
		const mint = proof.id.split(':')[0] || 'unknown';
		if (!acc[mint]) acc[mint] = [];
		acc[mint].push(proof);
		return acc;
	}, {} as Record<string, typeof $walletProofs>);

	$: balance = $walletBalance;
	$: amountNum = parseInt(amount) || 0;
	$: canSend = amountNum > 0 && amountNum <= balance && !$isProcessing && selectedMint;

	async function handleSend() {
		error = '';
		generatedToken = null;
		
		if (!amountNum || amountNum <= 0) {
			error = 'Please enter a valid amount';
			return;
		}
		
		if (amountNum > balance) {
			error = 'Insufficient balance';
			return;
		}

		if (!selectedMint) {
			error = 'Please select a mint';
			return;
		}
		
		const token = await sendToken(amountNum, selectedMint);
		
		if (token) {
			generatedToken = token;
		} else {
			error = $processingStatus || 'Failed to create token';
		}
	}

	async function copyToken() {
		if (!generatedToken) return;
		
		try {
			await navigator.clipboard.writeText(generatedToken);
			copied = true;
			setTimeout(() => copied = false, 2000);
		} catch (e) {
			console.error('Failed to copy:', e);
		}
	}

	function reset() {
		amount = '';
		generatedToken = null;
		error = '';
		copied = false;
	}

	function goBack() {
		const currentPath = $page.url.pathname;
		const parentPath = currentPath.substring(0, currentPath.lastIndexOf('/'));
		goto(parentPath);
	}
</script>

<svelte:window
	on:keydown={(e) => {
		if (e.key === 'Escape') {
			goBack();
		}
	}}
/>

<div class="bg-base-300 bg-opacity-95 h-full flex flex-col">
	<!-- Header -->
	<div class="px-4 pt-safe flex justify-between h-20 items-center border-b border-white/10">
		<button 
			class="p-2 hover:bg-white/10 rounded-lg transition-colors" 
			on:click={goBack}
		>
			<Icon icon="ri:arrow-down-s-line" class="text-2xl" />
		</button>
		<h2 class="text-xl font-bold">Send Cashu</h2>
		<div class="w-10"></div>
	</div>

	<!-- Content -->
	<div class="flex-1 overflow-y-auto p-6">
		{#if generatedToken}
			<!-- Token Generated State -->
			<div class="text-center space-y-6">
				<div class="w-20 h-20 mx-auto bg-success/20 rounded-full flex items-center justify-center">
					<Icon icon="mdi:check-circle" class="text-5xl text-success" />
				</div>
				
				<div>
					<h3 class="text-2xl font-bold mb-2">Token Created!</h3>
					<p class="text-base-content/60">Share this token with the recipient</p>
				</div>

				<div class="bg-base-200 p-4 rounded-xl">
					<div class="text-xs text-base-content/50 mb-2 uppercase tracking-wider">Cashu Token</div>
					<div class="break-all font-mono text-sm max-h-32 overflow-y-auto">
						{generatedToken}
					</div>
				</div>

				<div class="grid grid-cols-2 gap-4">
					<button 
						class="btn btn-primary gap-2"
						on:click={copyToken}
					>
						<Icon icon={copied ? "mdi:check" : "mdi:content-copy"} class="text-lg" />
						{copied ? 'Copied!' : 'Copy'}
					</button>
					<button 
						class="btn btn-outline gap-2"
						on:click={reset}
					>
						<Icon icon="mdi:plus" class="text-lg" />
						New
					</button>
				</div>
			</div>
		{:else}
			<!-- Input Form -->
			<div class="space-y-6">
				<!-- Balance Info -->
				<div class="text-center p-4 bg-base-200 rounded-xl">
					<div class="text-sm text-base-content/60 mb-1">Available Balance</div>
					<div class="flex items-center justify-center gap-2">
						<Icon icon="bitcoin-icons:satoshi-v2-filled" class="text-2xl text-warning" />
						<span class="text-3xl font-bold">{balance.toLocaleString()}</span>
						<span class="text-base-content/60">sats</span>
					</div>
				</div>

				<!-- Amount Input -->
				<div class="space-y-2">
					<label class="text-sm font-medium text-base-content/70">Amount (sats)</label>
					<div class="join w-full">
						<div class="join-item bg-base-200 flex items-center px-4">
							<Icon icon="bitcoin-icons:satoshi-v2-filled" class="text-xl" />
						</div>
						<input
							type="number"
							placeholder="0"
							class="input input-bordered join-item flex-1 text-lg"
							bind:value={amount}
							min="1"
							max={balance}
							disabled={$isProcessing}
						/>
					</div>
				</div>

				<!-- Quick Amount Buttons -->
				<div class="flex flex-wrap gap-2">
					{#each [21, 42, 100, 500, 1000] as quickAmount}
						<button
							class="btn btn-sm btn-ghost"
							on:click={() => amount = quickAmount.toString()}
							disabled={quickAmount > balance || $isProcessing}
						>
							{quickAmount}
						</button>
					{/each}
					<button
						class="btn btn-sm btn-ghost"
						on:click={() => amount = balance.toString()}
						disabled={$isProcessing}
					>
						Max
					</button>
				</div>

				<!-- Error Message -->
				{#if error}
					<div class="alert alert-error">
						<Icon icon="mdi:alert-circle" class="text-xl" />
						<span>{error}</span>
					</div>
				{/if}

				<!-- Status -->
				{#if $isProcessing}
					<div class="alert alert-info">
						<span class="loading loading-spinner loading-sm"></span>
						<span>{$processingStatus}</span>
					</div>
				{/if}

				<!-- Send Button -->
				<button
					class="btn btn-primary btn-lg w-full gap-2"
					on:click={handleSend}
					disabled={!canSend}
				>
					{#if $isProcessing}
						<span class="loading loading-spinner loading-sm"></span>
						<span>Creating...</span>
					{:else}
						<Icon icon="mdi:send" class="text-xl" />
						<span>Create Token</span>
					{/if}
				</button>

				<!-- Info -->
				<div class="text-center text-sm text-base-content/50">
					<p>This will create a Cashu token that can be redeemed by anyone.</p>
					<p class="mt-1">Share it securely with the recipient.</p>
				</div>
			</div>
		{/if}
	</div>
</div>
