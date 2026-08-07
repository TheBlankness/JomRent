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
	let referralCode = $state(page.url.searchParams.get('ref')?.trim().toUpperCase() ?? '');
	const next = $derived(safeRedirectTarget(page.url.searchParams.get('next'), ''));
	const invitationToken = $derived(next.match(/^\/invite\/([^/?#]+)/)?.[1] ?? '');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		messageKind = 'error';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		try {
			if (stage === 'phone') {
				phone = normalizePhone(String(form.get('phone') ?? ''));
				referralCode = String(form.get('referralCode') ?? referralCode)
					.trim()
					.toUpperCase();
				const intent = await fetch('/api/auth/signup-intent', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({
						phone,
						referralCode: referralCode || undefined,
						invitationToken: invitationToken || undefined
					})
				});
				const intentBody = await intent.json();
				if (!intent.ok) {
					message = intentBody.message ?? 'This invitation cannot be used.';
					return;
				}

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
			const destination = next || `/onboarding?ref=${encodeURIComponent(referralCode)}`;
			await goto(destination, { invalidateAll: true });
		} catch (error) {
			message = getAuthErrorMessage(error, 'We could not create your account. Please try again.');
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head><title>Create account - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">{invitationToken ? 'Tenancy invitation' : 'Referral signup'}</p>
	<h1>Join JomRent with WhatsApp</h1>
	<p>
		{stage === 'phone'
			? invitationToken
				? 'Verify the WhatsApp number attached to your tenancy invitation.'
				: 'Enter your referral code and WhatsApp number to create an account.'
			: `Enter the code sent to ${phone}.`}
	</p>
</div>

<form class="stack" onsubmit={submit}>
	{#if stage === 'phone'}
		{#if !invitationToken}
			<label>
				<span>Referral code</span>
				<input
					name="referralCode"
					autocomplete="off"
					bind:value={referralCode}
					required
					placeholder="Enter your referral code"
				/>
			</label>
		{/if}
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
		{pending ? 'Please wait...' : stage === 'phone' ? 'Send WhatsApp code' : 'Verify and continue'}
	</button>
	{#if stage === 'otp'}
		<button class="button secondary full" type="button" onclick={() => (stage = 'phone')}>
			Use another number
		</button>
	{/if}
</form>

<p class="auth-switch">
	Already have an account? <a href="/auth/sign-in">Sign in with WhatsApp</a>
</p>
