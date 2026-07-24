<script lang="ts">
	let { data, form } = $props();
</script>

<svelte:head><title>Notification settings - JomRent</title></svelte:head>

<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Preferences</p>
			<h1>Notifications</h1>
			<p>Choose how JomRent may contact you about rent, payments, and maintenance.</p>
		</div>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	<section class="panel settings-panel">
		<form class="stack" method="POST">
			<label class="consent-row">
				<input name="emailEnabled" type="checkbox" checked={data.preferences.emailEnabled} />
				<span
					><strong>Email notifications</strong><small
						>Rent reminders, payment decisions, and maintenance updates.</small
					></span
				>
			</label>
			<label class="consent-row">
				<input name="whatsappEnabled" type="checkbox" checked={data.preferences.whatsappEnabled} />
				<span
					><strong>WhatsApp notifications</strong><small
						>I consent to operational messages at the number below. This can be withdrawn at any
						time.</small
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
				WhatsApp messages are sent through JomRent's connected service only after you opt in. You
				can withdraw consent here at any time.
			</p>
			<div class="form-actions">
				<button class="button primary" type="submit">Save preferences</button>
			</div>
		</form>
	</section>
</main>
