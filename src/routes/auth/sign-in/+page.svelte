<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAuthClient, getAuthErrorMessage } from '$lib/auth/client';
	import { safeRedirectTarget } from '$lib/auth/redirect';

	let pending = $state(false);
	let message = $state('');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		try {
			const result = await getAuthClient().signIn.email({
				email: String(form.get('email') ?? ''),
				password: String(form.get('password') ?? ''),
				rememberMe: form.get('remember') === 'on'
			});
			if (result.error) {
				message = getAuthErrorMessage(
					result.error,
					'We could not sign you in. Check your details and try again.'
				);
				return;
			}
			await goto(safeRedirectTarget(page.url.searchParams.get('next'), '/app'), {
				invalidateAll: true
			});
		} catch (error) {
			message = getAuthErrorMessage(
				error,
				'We could not sign you in. Check your details and try again.'
			);
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head><title>Sign in - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Welcome back</p>
	<h1>Sign in to JomRent</h1>
	<p>Manage rent, homes and maintenance from one calm workspace.</p>
</div>

<form class="stack" onsubmit={submit}>
	<label>
		<span>Email address</span>
		<input name="email" type="email" autocomplete="email" required placeholder="you@example.com" />
	</label>
	<label>
		<span>Password</span>
		<input name="password" type="password" autocomplete="current-password" required minlength="8" />
	</label>
	<div class="form-row form-row-between">
		<label class="checkbox-label"
			><input name="remember" type="checkbox" checked /> <span>Remember me</span></label
		>
		<a href="/auth/forgot-password">Forgot password?</a>
	</div>
	{#if message}<p class="form-message error" role="alert">{message}</p>{/if}
	<button class="button primary full" type="submit" disabled={pending}>
		{pending ? 'Signing in...' : 'Sign in'}
	</button>
</form>

<p class="auth-switch">New to JomRent? <a href="/auth/sign-up">Create an account</a></p>
