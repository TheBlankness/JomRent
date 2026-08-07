<script lang="ts">
	let { data, form } = $props();
	const money = (v: string) =>
		new Intl.NumberFormat('en-MY', {
			style: 'currency',
			currency: 'MYR',
			maximumFractionDigits: 0
		}).format(Number(v));
</script>

<svelte:head><title>Tenancy invitation - JomRent</title></svelte:head>
<div class="auth-shell">
	<a class="brand auth-brand" href="/"><span class="brand-mark">J</span><span>JomRent</span></a>
	<div class="auth-card invite-card">
		{#if data.invite}<div class="auth-heading">
				<p class="eyebrow">You are invited</p>
				<h1>Welcome home.</h1>
				<p>Join the shared rental record for this tenancy.</p>
			</div>
			<div class="invite-summary">
				<span aria-hidden="true">+</span>
				<div>
					<strong>{data.invite.property_name}</strong><small>Unit {data.invite.unit_label}</small>
				</div>
				<b>{money(data.invite.monthly_rent)}<small>/ month</small></b>
			</div>
			{#if form?.message}<p class="form-message error">{form.message}</p>{/if}
			<form method="POST">
				<button class="button primary full">Accept tenancy invitation</button>
			</form>
			<p class="auth-switch">
				Signed in as {data.user?.phoneNumber ?? data.invite.phone}
			</p>{:else}<div class="empty-state">
				<span aria-hidden="true">+</span>
				<h2>Invitation not found</h2>
				<p>Ask your landlord for a new secure invitation link.</p>
				<a class="button secondary" href="/">Back home</a>
			</div>{/if}
	</div>
</div>
