<script lang="ts">
	import Icon from '@iconify/svelte';
	import { goto } from '$app/navigation';
	import { nip19 } from 'nostr-tools';
	import { getContext } from 'svelte';
	import type { PagerAnimator } from 'src/controller/PagerAnimator';

	let pagerAnimator: PagerAnimator | undefined = getContext('animator');

	let value = '';
	let hex = '';
	let error = '';
	let valid = false;

	function validate() {
		const v = value.trim();
		error = '';
		hex = '';
		valid = false;
		if (!v) return;

		// Accept raw hex
		if (/^[0-9a-fA-F]{64}$/.test(v)) {
			hex = v.toLowerCase();
			valid = true;
			return;
		}

		// Accept npub or nprofile
		try {
			const decoded = nip19.decode(v);
			if (decoded.type === 'npub') {
				hex = decoded.data as string;
				valid = true;
				return;
			}
			if (decoded.type === 'nprofile') {
				hex = (decoded.data as any).pubkey;
				valid = true;
				return;
			}
			error = 'Unsupported bech32 type. Paste an npub or nprofile.';
		} catch (e) {
			error = 'Invalid npub or hex pubkey.';
		}
	}

	function submit() {
		validate();
		if (!valid || !hex) return;
		goto(`/chat/dm/${hex}`);
	}

	function goBack() {
		pagerAnimator?.goBack();
	}

	$: validate(); // re-validate as user types
</script>

<div class="w-full h-full bg-base-300 bg-opacity-95 flex flex-col">
	<!-- Header -->
	<div class="pt-safe px-4 py-4 flex items-center gap-4">
		<button class="btn btn-circle btn-sm btn-ghost" on:click={goBack}>
			<Icon icon="mingcute:down-line" class="text-xl" />
		</button>
		<h2 class="text-xl font-semibold">New Message</h2>
	</div>

	<!-- Content -->
	<div class="flex-1 px-4 pb-4 overflow-y-auto">
		<div class="max-w-xl mx-auto">
			<div class="flex flex-col items-center text-center mb-6">
				<div class="mb-4">
					<span
						class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-base-200 text-primary"
					>
						<Icon icon="material-symbols:chat-add-on-outline-rounded" class="text-3xl" />
					</span>
				</div>

				<h3 class="text-2xl font-semibold mb-2">Start a Conversation</h3>
				<p class="text-base-content/70">
					Send an encrypted direct message to another player.
				</p>
			</div>

			<div class="bg-base-200 rounded-xl p-4 space-y-4">
				<div>
					<label class="label" for="npub-input">
						<span class="label-text">Enter npub, nprofile, or hex pubkey</span>
					</label>
					<input
						class="input input-bordered w-full"
						placeholder="npub1..."
						bind:value
						on:keydown={(e) => e.key === 'Enter' && submit()}
						autocomplete="off"
						spellcheck="false"
						id="npub-input"
					/>
				</div>

				{#if error}
					<div class="text-error text-sm">{error}</div>
				{/if}

				<button class="btn btn-primary w-full" disabled={!valid} on:click={submit}>
					<Icon icon="teenyicons:add-outline" class="text-lg mr-2" />
					Start Chat
				</button>
			</div>

			<div class="mt-6 text-center">
				<p class="text-sm text-base-content/60">
					Messages are encrypted using Nostr's Kind 4 (NIP-04) encryption.
				</p>
			</div>
		</div>
	</div>
</div>
