<script lang="ts">
	let { data, form } = $props();
	import { page } from '$app/state';
	let tenancyOpen = $state(false);
	let inviteTenancy = $state<string | null>(null);
	let created = $derived(page.url.searchParams.get('created') === '1');
	const money = (v: string | number) =>
		new Intl.NumberFormat('en-MY', {
			style: 'currency',
			currency: 'MYR',
			maximumFractionDigits: 0
		}).format(Number(v));
	async function copyInvite() {
		if (form?.inviteUrl) await navigator.clipboard.writeText(form.inviteUrl);
	}
</script>

<svelte:head><title>Tenancies - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Rental records</p>
			<h1>Tenancies</h1>
			<p>Connect units, rental terms and the people who call them home.</p>
		</div>
		<a class="button primary" href="/app/landlord/tenancies/create">Create tenancy</a>
	</header>
	{#if form?.message || created}<div class="toast-message">
			<span>{form?.message ?? 'Tenancy created.'}</span>{#if form?.inviteUrl}<button
					onclick={copyInvite}>Copy invite link</button
				>{/if}
		</div>{/if}
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">All records</p>
				<h2>{data.tenancies.length} tenancies</h2>
			</div>
		</div>
		{#if data.tenancies.length}<div class="data-table tenancy-table">
				<div class="table-labels table-row">
					<span>Home</span><span>Tenant</span><span>Term</span><span>Status</span><span
						>Monthly rent</span
					><span></span>
				</div>
				{#each data.tenancies as tenancy}<div class="table-row">
						<span><strong>{tenancy.property_name}</strong><small>{tenancy.unit_label}</small></span
						><span
							>{#if tenancy.tenant_name}<strong>{tenancy.tenant_name}</strong><small
									>{tenancy.tenant_phone}</small
								>{:else}<em class="muted">Not linked</em>{/if}</span
						><span
							><strong
								>{new Date(tenancy.start_date).toLocaleDateString('en-MY', {
									month: 'short',
									year: 'numeric'
								})}</strong
							><small
								>{tenancy.end_date
									? `to ${new Date(tenancy.end_date).toLocaleDateString('en-MY', { month: 'short', year: 'numeric' })}`
									: 'Ongoing'}</small
							></span
						><span><em class={`badge ${tenancy.status}`}>{tenancy.status}</em></span><span
							><strong>{money(tenancy.monthly_rent)}</strong></span
						><span
							><button class="table-action" onclick={() => (inviteTenancy = tenancy.id)}
								>Invite tenant</button
							></span
						>
					</div>{/each}
			</div>{:else}<div class="empty-state">
				<span aria-hidden="true">+</span>
				<h3>No tenancies yet</h3>
				<p>Create one after adding a property and unit.</p>
			</div>{/if}
	</section>
	{#if tenancyOpen}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (tenancyOpen = false)} aria-label="Close"
			></button>
			<form class="modal stack wide" method="POST" action="?/create">
				<div class="modal-head">
					<div>
						<p class="eyebrow">Rental terms</p>
						<h2>Create tenancy</h2>
					</div>
					<button type="button" onclick={() => (tenancyOpen = false)}>Close</button>
				</div>
				<label
					><span>Unit</span><select name="unitId" required
						><option value="">Choose a unit</option>{#each data.units as unit}<option
								value={unit.id}>{unit.property_name} / {unit.label}</option
							>{/each}</select
					></label
				>
				<div class="form-grid">
					<label><span>Start date</span><input name="startDate" type="date" required /></label
					><label
						><span>End date <small>Optional</small></span><input
							name="endDate"
							type="date"
						/></label
					>
				</div>
				<div class="form-grid">
					<label
						><span>Monthly rent</span><input
							name="monthlyRent"
							type="number"
							step="0.01"
							min="1"
							required
						/></label
					><label
						><span>Security deposit</span><input
							name="securityDeposit"
							type="number"
							step="0.01"
							min="0"
							value="0"
							required
						/></label
					>
				</div>
				<div class="form-grid">
					<label
						><span>Due day (1-28)</span><input
							name="dueDay"
							type="number"
							min="1"
							max="28"
							value="1"
							required
						/></label
					><label
						><span>Grace days</span><input
							name="graceDays"
							type="number"
							min="0"
							max="30"
							value="0"
							required
						/></label
					>
				</div>
				<div class="form-grid">
					<label
						><span>Late fee</span><select name="lateFeeType"
							><option value="none">None</option><option value="fixed">Fixed MYR</option><option
								value="percentage">Percentage</option
							></select
						></label
					><label
						><span>Late fee value</span><input
							name="lateFeeValue"
							type="number"
							min="0"
							step="0.01"
							value="0"
						/></label
					>
				</div>
				<button class="button primary full">Create tenancy</button>
			</form>
		</div>{/if}
	{#if inviteTenancy}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (inviteTenancy = null)} aria-label="Close"
			></button>
			<form class="modal stack" method="POST" action="?/invite">
				<input type="hidden" name="tenancyId" value={inviteTenancy} />
				<div class="modal-head">
					<div>
						<p class="eyebrow">Secure link</p>
						<h2>Invite tenant</h2>
					</div>
					<button type="button" onclick={() => (inviteTenancy = null)}>Close</button>
				</div>
				<p class="modal-copy">
					The link expires in seven days and can only be accepted by this WhatsApp number.
				</p>
				<label
					><span>Tenant WhatsApp number</span><input
						name="phone"
						type="tel"
						placeholder="+60123456789"
						required
					/></label
				><button class="button primary full">Create invite link</button>
			</form>
		</div>{/if}
</main>
