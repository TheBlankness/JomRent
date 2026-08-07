<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAuthClient, getAuthErrorMessage } from '$lib/auth/client';
	import { safeRedirectTarget } from '$lib/auth/redirect';
	import { normalizePhone } from '$lib/phone';

	let pending = $state(false);
	let message = $state('');
	let phone = $state('');
	let stage = $state<'phone' | 'otp'>('phone');
	const referralCode = $derived(page.url.searchParams.get('ref')?.trim().toUpperCase() ?? '');
	const next = $derived(safeRedirectTarget(page.url.searchParams.get('next'), ''));
	const invitationToken = $derived(next.match(/^\/invite\/([^/?#]+)/)?.[1] ?? '');
	const authorized = $derived(Boolean(referralCode || invitationToken));

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		message = '';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		try {
			if (stage === 'phone') {
				phone = normalizePhone(String(form.get('phone') ?? ''));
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

				const result = await getAuthClient().phoneNumber.sendOtp({ phoneNumber: phone });
				if (result.error) {
					message = getAuthErrorMessage(result.error, 'We could not send a WhatsApp code.');
					return;
				}
				stage = 'otp';
				message = `We sent a 6-digit code to ${phone}.`;
				return;
			}

			const result = await getAuthClient().phoneNumber.verify({
				phoneNumber: phone,
				code: String(form.get('code') ?? '')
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

<svelte:head><title>Accept invitation - JomRent</title></svelte:head>

{#if authorized}
	<div class="auth-heading">
		<p class="eyebrow">Invitation accepted</p>
		<h1>Join JomRent with WhatsApp</h1>
		<p>
			{stage === 'phone'
				? 'Verify the WhatsApp number attached to your invitation.'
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
					inputmode="numeric"
					autocomplete="one-time-code"
					pattern="[0-9]{6}"
					maxlength="6"
					required
				/>
			</label>
		{/if}
		{#if message}<p class:success={stage === 'otp'} class="form-message" role="status">
				{message}
			</p>{/if}
		<button class="button primary full" type="submit" disabled={pending}>
			{pending
				? 'Please wait...'
				: stage === 'phone'
					? 'Send WhatsApp code'
					: 'Verify and continue'}
		</button>
		{#if stage === 'otp'}
			<button class="button secondary full" type="button" onclick={() => (stage = 'phone')}
				>Use another number</button
			>
		{/if}
	</form>
{:else}
	<div class="auth-heading">
		<p class="eyebrow">Invitation required</p>
		<h1>JomRent signup is referral-only.</h1>
		<p>Ask an existing JomRent user or your landlord for a secure invitation link.</p>
	</div>
	<a class="button secondary full" href="/auth/sign-in">Back to sign in</a>
{/if}
