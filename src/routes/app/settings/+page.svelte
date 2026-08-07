<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { getAuthClient, getAuthErrorMessage } from '$lib/auth/client';
	import { normalizePhone } from '$lib/phone';

	let { data, form } = $props();
	let copied = $state(false);
	let linkStage = $state<'phone' | 'code'>('phone');
	let linkPhone = $state(data.profile.phone ?? '');
	let linkCode = $state('');
	let linkPending = $state(false);
	let linkMessage = $state('');

	async function copyReferral() {
		if (!data.referral) return;
		await navigator.clipboard.writeText(data.referral.url);
		copied = true;
	}

	async function linkWhatsApp(event: SubmitEvent) {
		event.preventDefault();
		linkPending = true;
		linkMessage = '';

		try {
			linkPhone = normalizePhone(linkPhone);
			if (linkStage === 'phone') {
				const result = await getAuthClient().phoneNumber.sendOtp({ phoneNumber: linkPhone });
				if (result.error) {
					linkMessage = getAuthErrorMessage(result.error, 'We could not send a WhatsApp code.');
					return;
				}
				linkStage = 'code';
				linkMessage = 'We sent a verification code to your WhatsApp number.';
				return;
			}

			const result = await getAuthClient().phoneNumber.verify({
				phoneNumber: linkPhone,
				code: linkCode,
				updatePhoneNumber: true
			});
			if (result.error) {
				linkMessage = getAuthErrorMessage(result.error, 'That code is invalid or has expired.');
				return;
			}

			linkMessage = 'WhatsApp login is now linked to your account.';
			await invalidateAll();
		} catch (error) {
			linkMessage = getAuthErrorMessage(error, 'We could not link WhatsApp login.');
		} finally {
			linkPending = false;
		}
	}
</script>

<svelte:head><title>Settings - JomRent</title></svelte:head>

<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Preferences</p>
			<h1>Settings</h1>
			<p>Manage WhatsApp notifications and your referral-only signup link.</p>
		</div>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}

	<section class="panel settings-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Account access</p>
				<h2>WhatsApp login</h2>
			</div>
		</div>
		{#if data.user.phoneNumberVerified}
			<p class="privacy-note">
				Your WhatsApp login is verified{data.user.phoneNumber
					? ' for ' + data.user.phoneNumber
					: ''}.
			</p>
		{:else}
			<form class="stack" onsubmit={linkWhatsApp}>
				<label>
					<span>WhatsApp number <small>Include the country code.</small></span>
					<input
						name="linkPhone"
						type="tel"
						bind:value={linkPhone}
						readonly={linkStage === 'code'}
						required
						placeholder="+60123456789"
					/>
				</label>
				{#if linkStage === 'code'}
					<label>
						<span>Verification code</span>
						<input
							name="linkCode"
							inputmode="numeric"
							autocomplete="one-time-code"
							bind:value={linkCode}
							required
						/>
					</label>
				{/if}
				{#if linkMessage}<p class="toast-message">{linkMessage}</p>{/if}
				<div class="form-actions">
					<button class="button primary" type="submit" disabled={linkPending}>
						{linkPending
							? 'Please wait...'
							: linkStage === 'phone'
								? 'Send WhatsApp code'
								: 'Verify and link'}
					</button>
				</div>
			</form>
		{/if}
	</section>

	{#if data.canRefer}
		<section class="panel settings-panel">
			<div class="panel-head">
				<div>
					<p class="eyebrow">Referral-only signup</p>
					<h2>Your secure invitation link</h2>
				</div>
			</div>
			{#if data.referral}
				<div class="referral-link-row">
					<input readonly value={data.referral.url} aria-label="Referral link" />
					<button class="button secondary" type="button" onclick={copyReferral}
						>{copied ? 'Copied' : 'Copy link'}</button
					>
				</div>
				<p class="privacy-note">
					This link creates a {data.referral.role} account after WhatsApp verification.
				</p>
			{:else}
				<form method="POST" action="?/createReferral">
					<button class="button primary">Create my referral link</button>
				</form>
			{/if}
		</section>
	{/if}

	<section class="panel settings-panel">
		<form class="stack" method="POST" action="?/preferences">
			<label class="consent-row">
				<input name="emailEnabled" type="checkbox" checked={data.preferences.emailEnabled} />
				<span
					><strong>Email notifications</strong><small>Legacy rent and account email messages.</small
					></span
				>
			</label>
			<label class="consent-row">
				<input name="whatsappEnabled" type="checkbox" checked={data.preferences.whatsappEnabled} />
				<span
					><strong>WhatsApp notifications</strong><small
						>I consent to operational messages at the number below.</small
					></span
				>
			</label>
			<label>
				<span>WhatsApp number <small>Include country code, for example +60123456789</small></span>
				<input
					name="whatsappNumber"
					type="tel"
					value={data.preferences.whatsappNumber ?? ''}
					placeholder="+60123456789"
				/>
			</label>
			<p class="privacy-note">
				WhatsApp messages are sent only after you opt in. You can withdraw consent here at any time.
			</p>
			<div class="form-actions">
				<button class="button primary" type="submit">Save preferences</button>
			</div>
		</form>
	</section>
</main>
