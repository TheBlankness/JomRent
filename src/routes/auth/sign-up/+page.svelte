<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAuthClient, getAuthErrorMessage } from '$lib/auth/client';
	import { safeRedirectTarget } from '$lib/auth/redirect';

	let pending = $state(false);
	let message = $state('');
	let role = $state<'landlord' | 'tenant'>('landlord');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const password = String(form.get('password') ?? '');
		if (password !== String(form.get('confirmPassword') ?? '')) {
			pending = false;
			message = 'The passwords do not match.';
			return;
		}
		try {
			const result = await getAuthClient().signUp.email({
				name: String(form.get('name') ?? ''),
				email: String(form.get('email') ?? ''),
				password
			});
			if (result.error) {
				message = getAuthErrorMessage(result.error, 'We could not create your account.');
				return;
			}
			await goto(
				safeRedirectTarget(page.url.searchParams.get('next'), `/onboarding?role=${role}`),
				{
					invalidateAll: true
				}
			);
		} catch (error) {
			message = getAuthErrorMessage(error, 'We could not create your account.');
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head><title>Create account - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Get started</p>
	<h1>Create your account</h1>
	<p>Choose your starting workspace. You can be invited into other roles later.</p>
</div>

<div class="role-picker" aria-label="Account type">
	<button class:active={role === 'landlord'} type="button" onclick={() => (role = 'landlord')}>
		<strong>Landlord</strong><span>Manage properties and collections</span>
	</button>
	<button class:active={role === 'tenant'} type="button" onclick={() => (role = 'tenant')}>
		<strong>Tenant</strong><span>Track rent and report issues</span>
	</button>
</div>

<form class="stack" onsubmit={submit}>
	<label>
		<span>Full name</span>
		<input name="name" autocomplete="name" required minlength="2" placeholder="Your name" />
	</label>
	<label>
		<span>Email address</span>
		<input name="email" type="email" autocomplete="email" required placeholder="you@example.com" />
	</label>
	<div class="form-grid">
		<label>
			<span>Password</span>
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
	</div>
	{#if message}<p class="form-message error" role="alert">{message}</p>{/if}
	<button class="button primary full" type="submit" disabled={pending}>
		{pending ? 'Creating account...' : `Continue as ${role}`}
	</button>
</form>

<p class="auth-switch">Already registered? <a href="/auth/sign-in">Sign in</a></p>
