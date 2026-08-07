<script lang="ts">
	let { data, form } = $props();
	let copied = $state(false);

	async function copyReferral() {
		if (!data.bootstrapReferral) return;
		await navigator.clipboard.writeText(data.bootstrapReferral.url);
		copied = true;
		setTimeout(() => (copied = false), 1800);
	}
</script>

<svelte:head><title>System users - JomRent</title></svelte:head>

<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Super admin</p>
			<h1>System users</h1>
			<p>
				Platform-wide landlord and tenant totals. This page is isolated from both customer portals.
			</p>
		</div>
	</header>

	<section class="stat-grid">
		<article>
			<small>Total users</small><strong>{data.summary.total_users}</strong>
			<p>Completed JomRent profiles</p>
		</article>
		<article>
			<small>Landlords</small><strong>{data.summary.landlords}</strong>
			<p>Across {data.summary.organizations} organizations</p>
		</article>
		<article>
			<small>Tenants</small><strong>{data.summary.tenants}</strong>
			<p>{data.summary.active_tenancies} active tenancies</p>
		</article>
	</section>

	<section class="panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Bootstrap access</p>
				<h2>Add the first landlord</h2>
				<p>Create a referral link, then open it with a different WhatsApp number.</p>
			</div>
		</div>
		{#if form?.message}<p class="form-message success" role="status">{form.message}</p>{/if}
		{#if data.bootstrapReferral}
			<div class="referral-link-row">
				<input
					readonly
					value={data.bootstrapReferral.url}
					aria-label="First landlord referral link"
				/>
				<button class="button secondary" type="button" onclick={copyReferral}>
					{copied ? 'Copied' : 'Copy link'}
				</button>
			</div>
			<p><small>Referral code: {data.bootstrapReferral.code}</small></p>
		{:else}
			<form method="POST" action="?/createLandlordReferral">
				<button class="button primary">Create first-landlord referral</button>
			</form>
		{/if}
	</section>

	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Directory</p>
				<h2>All JomRent users</h2>
			</div>
			<span>{data.users.length} shown</span>
		</div>
		{#if data.users.length}
			<div class="data-table admin-user-table">
				<div class="table-labels table-row">
					<span>User</span><span>WhatsApp</span><span>Roles</span><span>Joined</span>
				</div>
				{#each data.users as user}
					<div class="table-row">
						<span class="person-cell"
							><i>{user.display_name.slice(0, 2).toUpperCase()}</i><b>{user.display_name}</b></span
						>
						<span
							><strong>{user.phone ?? 'Not set'}</strong><small
								>{user.phone_verified ? 'Verified' : 'Unverified'}</small
							></span
						>
						<span>{user.roles.join(', ') || 'No portal role'}</span>
						<span>{new Date(user.created_at).toLocaleDateString('en-MY')}</span>
					</div>
				{/each}
			</div>
		{:else}
			<div class="empty-state">
				<h3>No users yet</h3>
				<p>Completed signups will appear here.</p>
			</div>
		{/if}
	</section>
</main>
