<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAuthClient, getAuthErrorMessage } from '$lib/auth/client';
	import { safeRedirectTarget } from '$lib/auth/redirect';
	import { normalizePhone, phoneToAuthEmail } from '$lib/phone';

	let pending = $state(false);
	let message = $state('');
	let phone = $state('');
	let stage = $state<'phone' | 'otp'>('phone');
	let messageKind = $state<'success' | 'error'>('error');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		messageKind = 'error';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		try {
			if (stage === 'phone') {
				phone = normalizePhone(String(form.get('phone') ?? ''));
				const result = await getAuthClient().emailOtp.sendVerificationOtp({
					email: phoneToAuthEmail(phone),
					type: 'sign-in'
				});
				if (result.error) {
					message = getAuthErrorMessage(result.error, 'We could not send a WhatsApp code.');
					return;
				}
				stage = 'otp';
				messageKind = 'success';
				message = `We sent a 6-digit code to ${phone}.`;
				return;
			}

			const result = await getAuthClient().signIn.emailOtp({
				email: phoneToAuthEmail(phone),
				otp: String(form.get('code') ?? '')
			});
			if (result.error) {
				message = getAuthErrorMessage(result.error, 'That code is invalid or has expired.');
				return;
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
</script>

<svelte:head><title>Sign in - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Welcome back</p>
	<h1>Sign in with WhatsApp</h1>
	<p>
		{stage === 'phone'
			? 'We will send a one-time code to your WhatsApp number.'
			: `Enter the code sent to ${phone}.`}
	</p>
</div>

<form class="stack" onsubmit={submit}>
	{#if stage === 'phone'}
		<label>
			<span>WhatsApp number</span>
			<input name="phone" type="tel" autocomplete="tel" required placeholder="+60123456789" />
		</label>
	{:else}
		<label>
			<span>6-digit code</span>
			<input
				name="code"
				type="text"
				inputmode="numeric"
				autocomplete="one-time-code"
				pattern={'[0-9]{6}'}
				minlength="6"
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
		{pending ? 'Please wait...' : stage === 'phone' ? 'Send WhatsApp code' : 'Verify and sign in'}
	</button>
	{#if stage === 'otp'}
		<button class="button secondary full" type="button" onclick={() => (stage = 'phone')}
			>Use another number</button
		>
	{/if}
</form>

<p class="auth-switch">
	New to JomRent? <a href="/auth/sign-up">Create an account with a referral code</a>
</p>
