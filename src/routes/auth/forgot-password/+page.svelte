<script lang="ts">
	import { getAuthClient } from '$lib/auth/client';

	let pending = $state(false);
	let message = $state('');
	let sent = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const result = await getAuthClient().requestPasswordReset({
			email: String(form.get('email') ?? ''),
			redirectTo: `${window.location.origin}/auth/reset-password`
		});
		pending = false;
		if (result.error) {
			message = result.error.message ?? 'We could not send the recovery email.';
			return;
		}
		sent = true;
	}
</script>

<svelte:head><title>Reset password - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Account recovery</p>
	<h1>Reset your password</h1>
	<p>Enter your email and Neon Auth will send a secure recovery link.</p>
</div>

{#if sent}
	<div class="success-panel">
		<strong>Check your inbox</strong>
		<p>If the address is registered, a recovery email is on its way.</p>
	</div>
{:else}
	<form class="stack" onsubmit={submit}>
		<label>
			<span>Email address</span>
			<input
				name="email"
				type="email"
				autocomplete="email"
				required
				placeholder="you@example.com"
			/>
		</label>
		{#if message}<p class="form-message error" role="alert">{message}</p>{/if}
		<button class="button primary full" type="submit" disabled={pending}>
			{pending ? 'Sending...' : 'Send recovery email'}
		</button>
	</form>
{/if}

<p class="auth-switch"><a href="/auth/sign-in">Back to sign in</a></p>
