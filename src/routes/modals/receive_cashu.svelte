<script lang="ts">
	import Icon from '@iconify/svelte';
	import { getContext, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { walletBalance } from 'src/stores/wallet';
	import { receiveToken, isProcessing, processingStatus } from 'src/controller/wallet';

	let animator = getContext('animator');
	
	let tokenInput = '';
	let success = false;
	let receivedAmount = 0;
	let error = '';

	$: canReceive = tokenInput.trim().length > 0 && !$isProcessing;

	async function handleReceive() {
		error = '';
		success = false;
		receivedAmount = 0;
		
		const token = tokenInput.trim();
		
		if (!token) {
			error = 'Please enter a token';
			return;
		}
		
		// Basic validation - Cashu tokens start with specific prefixes
		if (!token.startsWith('cashu') && !token.includes('eyJwcm')) {
			error = 'Invalid token format';
			return;
		}
		
		const result = await receiveToken(token);
		
		if (result) {
			success = true;
			// Get the amount from the token (simplified)
			const prevBalance = $walletBalance;
			// Wait a tick for balance to update
			await tick();
			receivedAmount = $walletBalance - prevBalance;
		} else {
			error = $processingStatus || 'Failed to receive token';
		}
	}

	function reset() {
		tokenInput = '';
		success = false;
		receivedAmount = 0;
		error = '';
	}

	function goBack() {
		const currentPath = $page.url.pathname;
		const parentPath = currentPath.substring(0, currentPath.lastIndexOf('/'));
		goto(parentPath);
	}

	async function pasteFromClipboard() {
		try {
			const text = await navigator.clipboard.readText();
			tokenInput = text;
		} catch (e) {
			console.error('Failed to paste:', e);
			error = 'Could not access clipboard';
		}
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
		<h2 class="text-xl font-bold">Receive Cashu</h2>
		<div class="w-10"></div>
	</div>

	<!-- Content -->
	<div class="flex-1 overflow-y-auto p-6">
		{#if success}
			<!-- Success State -->
			<div class="text-center space-y-6">
				<div class="w-20 h-20 mx-auto bg-success/20 rounded-full flex items-center justify-center">
					<Icon icon="mdi:check-circle" class="text-5xl text-success" />
				</div>
				
				<div>
					<h3 class="text-2xl font-bold mb-2">Token Received!</h3>
					<p class="text-base-content/60">The sats have been added to your wallet</p>
				</div>

				<div class="bg-base-200 p-6 rounded-xl">
					<div class="text-sm text-base-content/50 mb-2 uppercase tracking-wider">Amount Received</div>
					<div class="flex items-center justify-center gap-2">
						<Icon icon="bitcoin-icons:satoshi-v2-filled" class="text-3xl text-warning" />
						<span class="text-4xl font-bold">{receivedAmount || '?'}</span>
						<span class="text-xl text-base-content/60">sats</span>
					</div>
				</div>

				<div class="bg-base-200 p-4 rounded-xl">
					<div class="text-xs text-base-content/50 mb-2 uppercase tracking-wider">New Balance</div>
					<div class="flex items-center justify-center gap-2">
						<Icon icon="bitcoin-icons:satoshi-v2-filled" class="text-xl text-warning" />
						<span class="text-2xl font-bold">{$walletBalance.toLocaleString()}</span>
						<span class="text-base-content/60">sats</span>
					</div>
				</div>

				<button 
					class="btn btn-primary btn-lg w-full gap-2"
					on:click={reset}
				>
					<Icon icon="mdi:plus" class="text-xl" />
					Receive Another
				</button>
			</div>
		{:else}
			<!-- Input Form -->
			<div class="space-y-6">
				<!-- Instructions -->
				<div class="text-center">
					<div class="w-16 h-16 mx-auto bg-primary/20 rounded-full flex items-center justify-center mb-4">
						<Icon icon="mdi:arrow-down-circle" class="text-4xl text-primary" />
					</div>
					<h3 class="text-xl font-bold mb-2">Paste Cashu Token</h3>
					<p class="text-base-content/60 text-sm">
						Enter a Cashu token to redeem it to your wallet
					</p>
				</div>

				<!-- Token Input -->
				<div class="space-y-2">
					<div class="relative">
						<textarea
							placeholder="cashuAeyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
							class="textarea textarea-bordered w-full h-32 font-mono text-sm"
							bind:value={tokenInput}
							disabled={$isProcessing}
						></textarea>
						{#if tokenInput}
							<button
								class="absolute top-2 right-2 btn btn-xs btn-ghost"
								on:click={() => tokenInput = ''}
								disabled={$isProcessing}
							>
								<Icon icon="mdi:close" />
							</button>
						{/if}
					</div>
					
					<button
						class="btn btn-sm btn-ghost gap-2"
						on:click={pasteFromClipboard}
						disabled={$isProcessing}
					>
						<Icon icon="mdi:content-paste" />
						Paste from Clipboard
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

				<!-- Receive Button -->
				<button
					class="btn btn-primary btn-lg w-full gap-2"
					on:click={handleReceive}
					disabled={!canReceive}
				>
					{#if $isProcessing}
						<span class="loading loading-spinner loading-sm"></span>
						<span>Redeeming...</span>
					{:else}
						<Icon icon="mdi:arrow-down" class="text-xl" />
						<span>Receive Token</span>
					{/if}
				</button>

				<!-- Info -->
				<div class="text-center text-sm text-base-content/50 space-y-1">
					<p>Cashu tokens are like digital cash.</p>
					<p>Anyone with the token can redeem it.</p>
					<p class="text-warning">Keep tokens secret until you're ready to redeem!</p>
				</div>
			</div>
		{/if}
	</div>
</div>
