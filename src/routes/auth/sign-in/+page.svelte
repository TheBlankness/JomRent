<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAuthClient, getAuthErrorMessage } from '$lib/auth/client';
	import { safeRedirectTarget } from '$lib/auth/redirect';
	import { normalizePhone } from '$lib/phone';

	let pending = $state(false);
	let message = $state('');
	let phone = $state('');
	let mode = $state<'whatsapp' | 'legacy-email'>('whatsapp');
	let stage = $state<'phone' | 'otp'>('phone');
	let messageKind = $state<'success' | 'error'>('error');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		messageKind = 'error';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		try {
			if (mode === 'legacy-email') {
				const result = await getAuthClient().signIn.email({
					email: String(form.get('email') ?? ''),
					password: String(form.get('password') ?? ''),
					rememberMe: true
				});
				if (result.error) {
					message = getAuthErrorMessage(
						result.error,
						'We could not sign you in. Check your details and try again.'
					);
					return;
				}
			} else if (stage === 'phone') {
				phone = normalizePhone(String(form.get('phone') ?? ''));
				const result = await getAuthClient().phoneNumber.sendOtp({ phoneNumber: phone });
				if (result.error) {
					message = getAuthErrorMessage(result.error, 'We could not send a WhatsApp code.');
					return;
				}
				stage = 'otp';
				messageKind = 'success';
				message = `We sent a 6-digit code to ${phone}.`;
				return;
			} else {
				const result = await getAuthClient().phoneNumber.verify({
					phoneNumber: phone,
					code: String(form.get('code') ?? '')
				});
				if (result.error) {
					message = getAuthErrorMessage(result.error, 'That code is invalid or has expired.');
					return;
				}
			}

			await goto(safeRedirectTarget(page.url.searchParams.get('next'), '/app'), {
				invalidateAll: true
			});
		} catch (error) {
			message = getAuthErrorMessage(error, 'We could not sign you in. Please try again.');
		} finally {
			pending = false;
		}
	}

	function switchMode() {
		mode = mode === 'whatsapp' ? 'legacy-email' : 'whatsapp';
		stage = 'phone';
		message = '';
		messageKind = 'error';
	}
</script>

<svelte:head><title>Sign in - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Welcome back</p>
	<h1>{mode === 'whatsapp' ? 'Sign in with WhatsApp' : 'Temporary email sign-in'}</h1>
	<p>
		{mode === 'legacy-email'
			? 'For the existing administrator while WhatsApp login is being linked.'
			: stage === 'phone'
				? 'We will send a one-time code to your WhatsApp number.'
				: `Enter the code sent to ${phone}.`}
	</p>
</div>

<form class="stack" onsubmit={submit}>
	{#if mode === 'legacy-email'}
		<label>
			<span>Email address</span>
			<input name="email" type="email" autocomplete="email" required />
		</label>
		<label>
			<span>Password</span>
			<input
				name="password"
				type="password"
				autocomplete="current-password"
				required
				minlength="8"
			/>
		</label>
		<p class="privacy-note">
			After signing in, link WhatsApp under Settings. This fallback will then be removed.
		</p>
	{:else if stage === 'phone'}
		<label>
			<span>WhatsApp number</span>
			<input name="phone" type="tel" autocomplete="tel" required placeholder="+60123456789" />
		</label>
	{:else}
		<label>
			<span>6-digit code</span>
			<input
				name="code"
				inputmode="numeric"
				autocomplete="one-time-code"
				pattern="[0-9]{6}"
				maxlength="6"
				required
			/>
		</label>
	{/if}
	{#if message}<p
			class:success={messageKind === 'success'}
			class:error={messageKind === 'error'}
			class="form-message"
			role="status"
		>
			{message}
		</p>{/if}
	<button class="button primary full" type="submit" disabled={pending}>
		{pending
			? 'Please wait...'
			: mode === 'legacy-email'
				? 'Sign in with email'
				: stage === 'phone'
					? 'Send WhatsApp code'
					: 'Verify and sign in'}
	</button>
	{#if mode === 'whatsapp' && stage === 'otp'}
		<button class="button secondary full" type="button" onclick={() => (stage = 'phone')}
			>Use another number</button
		>
	{/if}
</form>

<button class="button secondary full" type="button" onclick={switchMode}>
	{mode === 'whatsapp' ? 'Use temporary email sign-in' : 'Back to WhatsApp sign-in'}
</button>

<p class="auth-switch">New accounts require a referral or tenancy invitation.</p>
