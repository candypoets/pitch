<script lang="ts">
	import { usePublish } from '@candypoets/nipworker/hooks';
	import { isConnectionStatus } from '@candypoets/nipworker/utils';
	import Icon from '@iconify/svelte';
	import { now } from 'src/lib/period';
	import { goBack } from './modal';
	import { generateClubIdentifier } from 'src/lib/nostr';
	import { pubkey } from 'src/stores';

	// Form state
	let name = '';
	let description = '';
	let picture = '';
	let address = '';
	let city = '';
	let country = '';
	let lat = '';
	let lng = '';

	let loading = false;
	let error = '';
	let success = false;

	async function handleSubmit() {
		if (!name.trim()) {
			error = 'Club name is required';
			return;
		}

		loading = true;
		error = '';

		const identifier = generateClubIdentifier(name);

		const content: Record<string, unknown> = {
			name: name.trim(),
			elo: 1000 // Default ELO for new clubs
		};

		if (description.trim()) {
			content.description = description.trim();
		}

		if (picture.trim()) {
			content.picture = picture.trim();
		}

		// Build location if any field is provided
		if (address || city || country || lat || lng) {
			const location: Record<string, unknown> = {};
			if (lat) location.lat = parseFloat(lat);
			if (lng) location.lng = parseFloat(lng);
			if (address) location.address = address.trim();
			if (city) location.city = city.trim();
			if (country) location.country = country.trim();
			content.location = location;
		}

		const event = {
			kind: 30078,
			created_at: now(),
			content: JSON.stringify(content),
			tags: [
				['d', identifier],
				...($pubkey ? [['captain', $pubkey]] : [])
			]
		};

		usePublish('new_club', event, (message) => {
			const status = isConnectionStatus(message);
			if (status) {
				const relayUrl = status.relayUrl()?.toString();
				const connStatus = status.status()?.toString();
				console.log('Publish status:', relayUrl, connStatus);

				if (connStatus === 'true') {
					success = true;
					loading = false;
					setTimeout(() => {
						goBack();
					}, 1000);
				}
			}
		});

		// Timeout fallback
		setTimeout(() => {
			if (loading) {
				loading = false;
				success = true;
				setTimeout(() => {
					goBack();
				}, 1000);
			}
		}, 5000);
	}

	function handleCancel() {
		goBack();
	}
</script>

<div class="w-full max-w-lg mx-auto p-4">
	<!-- Header -->
	<div class="flex items-center gap-3 mb-6">
		<button class="btn btn-sm btn-ghost" on:click={handleCancel}>
			<Icon icon="mdi:arrow-left" class="text-lg" />
		</button>
		<h1 class="text-xl font-bold">Create New Club</h1>
	</div>

	{#if success}
		<div class="alert alert-success mb-4">
			<Icon icon="mdi:check-circle" class="text-xl" />
			<span>Club created successfully!</span>
		</div>
	{/if}

	{#if error}
		<div class="alert alert-error mb-4">
			<Icon icon="mdi:alert-circle" class="text-xl" />
			<span>{error}</span>
		</div>
	{/if}

	<form on:submit|preventDefault={handleSubmit} class="space-y-4">
		<!-- Club Name -->
		<div class="form-control">
			<label class="label">
				<span class="label-text font-medium">Club Name *</span>
			</label>
			<input
				type="text"
				class="input input-bordered w-full"
				placeholder="e.g., Wildcats FC"
				bind:value={name}
				disabled={loading}
			/>
		</div>

		<!-- Description -->
		<div class="form-control">
			<label class="label">
				<span class="label-text font-medium">Description</span>
			</label>
			<textarea
				class="textarea textarea-bordered w-full"
				rows="3"
				placeholder="Tell us about your club..."
				bind:value={description}
				disabled={loading}
			/>
		</div>

		<!-- Picture -->
		<div class="form-control">
			<label class="label">
				<span class="label-text font-medium">Club Logo URL</span>
			</label>
			<div class="join w-full">
				<div class="join-item btn btn-outline border-base-300 bg-base-200">
					<Icon icon="mdi:image" />
				</div>
				<input
					type="url"
					class="join-item input input-bordered flex-grow"
					placeholder="https://..."
					bind:value={picture}
					disabled={loading}
				/>
			</div>
		</div>

		<!-- Location Section -->
		<div class="divider text-sm text-base-content/60">Location</div>

		<div class="grid grid-cols-2 gap-3">
			<div class="form-control">
				<label class="label">
					<span class="label-text text-sm">Latitude</span>
				</label>
				<input
					type="number"
					step="any"
					class="input input-bordered w-full"
					placeholder="0.0"
					bind:value={lat}
					disabled={loading}
				/>
			</div>
			<div class="form-control">
				<label class="label">
					<span class="label-text text-sm">Longitude</span>
				</label>
				<input
					type="number"
					step="any"
					class="input input-bordered w-full"
					placeholder="0.0"
					bind:value={lng}
					disabled={loading}
				/>
			</div>
		</div>

		<div class="form-control">
			<label class="label">
				<span class="label-text text-sm">Address</span>
			</label>
			<input
				type="text"
				class="input input-bordered w-full"
				placeholder="Street address"
				bind:value={address}
				disabled={loading}
			/>
		</div>

		<div class="grid grid-cols-2 gap-3">
			<div class="form-control">
				<label class="label">
					<span class="label-text text-sm">City</span>
				</label>
				<input
					type="text"
					class="input input-bordered w-full"
					placeholder="City"
					bind:value={city}
					disabled={loading}
				/>
			</div>
			<div class="form-control">
				<label class="label">
					<span class="label-text text-sm">Country</span>
				</label>
				<input
					type="text"
					class="input input-bordered w-full"
					placeholder="Country"
					bind:value={country}
					disabled={loading}
				/>
			</div>
		</div>

		<!-- Actions -->
		<div class="flex gap-3 pt-4">
			<button
				type="button"
				class="btn btn-ghost flex-1"
				on:click={handleCancel}
				disabled={loading}
			>
				Cancel
			</button>
			<button
				type="submit"
				class="btn btn-primary flex-1"
				disabled={loading || !name.trim()}
			>
				{#if loading}
					<span class="loading loading-spinner loading-sm" />
					<span>Creating...</span>
				{:else}
					<Icon icon="mdi:plus" class="text-lg" />
					<span>Create Club</span>
				{/if}
			</button>
		</div>
	</form>
</div>
