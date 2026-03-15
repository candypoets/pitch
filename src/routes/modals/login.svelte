<script lang="ts">
	import Icon from '@iconify/svelte';
	import { getContext } from 'svelte';
	import { goto } from '$app/navigation';
	import { login, isLoggingIn } from 'src/stores';
	import { go } from './modal';

	let animator = getContext('animator');

	let nsecInput = '';
	let showPassword = false;
	let error = '';

	async function handleLogin() {
		error = '';
		
		if (!nsecInput.trim()) {
			error = 'Please enter your nsec key';
			return;
		}

		try {
			await login(nsecInput.trim());
			
			// Close modal after successful login
			if (animator) {
				animator.goBack();
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Login failed';
		}
	}

	function clearInput() {
		nsecInput = '';
		error = '';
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
		<h2 class="text-xl font-bold">Sign In</h2>
		<div class="w-10"></div>
	</div>

	<!-- Content -->
	<div class="flex-1 flex flex-col items-center justify-center px-6 py-8">
		<!-- Logo -->
		<div class="text-center mb-8">
			<h1 class="text-4xl md:text-5xl font-bold tracking-tight mb-2">
				<span class="text-primary">Pitch</span>
			</h1>
			<p class="text-base-content/60 text-sm">
				Decentralized Soccer Federation
			</p>
		</div>

		<!-- Login Form -->
		<div class="w-full max-w-sm space-y-6">
			<form on:submit|preventDefault={handleLogin} class="space-y-4">
				<!-- nsec Input -->
				<div class="relative">
					<div class="absolute left-4 top-1/2 -translate-y-1/2 text-base-content/40">
						<Icon icon="ri:key-2-line" class="text-lg" />
					</div>
					
					{#if showPassword}
						<input
							type="text"
							placeholder="nsec1..."
							class="w-full pl-12 pr-20 py-4 bg-base-200 border border-base-300 rounded-xl text-base-content placeholder:text-base-content/30 focus:outline-none focus:border-primary/50 transition-all"
							bind:value={nsecInput}
							disabled={$isLoggingIn}
						/>
					{:else}
						<input
							type="password"
							placeholder="nsec1..."
							class="w-full pl-12 pr-20 py-4 bg-base-200 border border-base-300 rounded-xl text-base-content placeholder:text-base-content/30 focus:outline-none focus:border-primary/50 transition-all"
							bind:value={nsecInput}
							disabled={$isLoggingIn}
						/>
					{/if}

					<!-- Toggle visibility -->
					<button
						type="button"
						class="absolute right-11 top-1/2 -translate-y-1/2 p-2 text-base-content/40 hover:text-base-content transition-colors"
						on:click={() => showPassword = !showPassword}
						disabled={$isLoggingIn}
					>
						<Icon icon={showPassword ? 'ri:eye-off-line' : 'ri:eye-line'} class="text-lg" />
					</button>

					<!-- Clear button -->
					{#if nsecInput}
						<button
							type="button"
							class="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-base-content/40 hover:text-base-content transition-colors"
							on:click={clearInput}
							disabled={$isLoggingIn}
						>
							<Icon icon="ri:close-circle-fill" class="text-lg" />
						</button>
					{/if}
				</div>

				<!-- Error Message -->
				{#if error}
					<div class="flex items-center gap-2 text-error text-sm px-1">
						<Icon icon="ri:error-warning-line" />
						<span>{error}</span>
					</div>
				{/if}

				<!-- Login Button -->
				<button
					type="submit"
					class="w-full py-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-content font-semibold text-lg transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20 hover:shadow-primary/30"
					disabled={$isLoggingIn || !nsecInput}
				>
					{#if $isLoggingIn}
						<span class="loading loading-spinner loading-sm"></span>
						<span>Signing in...</span>
					{:else}
						<Icon icon="ri:login-circle-line" class="text-xl" />
						<span>Sign In</span>
					{/if}
				</button>
			</form>

			<!-- Help Text -->
			<div class="text-center space-y-2 pt-4">
				<p class="text-xs text-base-content/40">
					Your nsec key is stored locally in your browser.
				</p>
				<a 
					href="https://nostr.com" 
					target="_blank" 
					rel="noopener noreferrer"
					class="text-xs text-primary hover:text-primary/80 transition-colors inline-flex items-center gap-1"
				>
					<Icon icon="ri:question-line" />
					What's Nostr?
				</a>
			</div>
		</div>
	</div>
</div>
