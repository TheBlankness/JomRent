<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAuthClient } from '$lib/auth/client';

	let pending = $state(false);
	let message = $state('');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		const token = page.url.searchParams.get('token') ?? undefined;
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const password = String(form.get('password') ?? '');
		if (password !== String(form.get('confirmPassword') ?? '')) {
			pending = false;
			message = 'The passwords do not match.';
			return;
		}
		const result = await getAuthClient().resetPassword({ newPassword: password, token });
		pending = false;
		if (result.error) {
			message = result.error.message ?? 'This recovery link is invalid or has expired.';
			return;
		}
		await goto('/auth/sign-in?reset=success');
	}
</script>

<svelte:head><title>Choose a new password - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Account recovery</p>
	<h1>Choose a new password</h1>
	<p>Use at least eight characters and avoid reusing an old password.</p>
</div>

<form class="stack" onsubmit={submit}>
	<label>
		<span>New password</span>
		<input name="password" type="password" autocomplete="new-password" required minlength="8" />
	</label>
	<label>
		<span>Confirm password</span>
		<input
			name="confirmPassword"
			type="password"
			autocomplete="new-password"
			required
			minlength="8"
		/>
	</label>
	{#if message}<p class="form-message error" role="alert">{message}</p>{/if}
	<button class="button primary full" type="submit" disabled={pending}>
		{pending ? 'Updating...' : 'Update password'}
	</button>
</form>
