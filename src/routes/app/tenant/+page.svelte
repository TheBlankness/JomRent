<script lang="ts">
	let { data } = $props();
	const money = (v: string | number) =>
		new Intl.NumberFormat('en-MY', {
			style: 'currency',
			currency: 'MYR',
			maximumFractionDigits: 0
		}).format(Number(v));
	let active = $derived(data.homes.find((h: any) => h.status === 'active') || data.homes[0]);
</script>

<svelte:head><title>Tenant overview - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Tenant workspace</p>
			<h1>Hi, welcome home.</h1>
			<p>Your rent, receipts and maintenance updates stay together here.</p>
		</div>
		<div class="header-actions">
			<a class="button secondary" href="/app/tenant/issues">Report issue</a><a
				class="button primary"
				href="/app/tenant/payments">Declare payment</a
			>
		</div>
	</header>
	{#if active}<section class="tenant-home-card">
			<div>
				<p class="eyebrow">Current home</p>
				<h2>{active.property_name}</h2>
				<span>Unit {active.unit_label} / Rent due on day {active.due_day}</span>
			</div>
			<strong>{money(active.monthly_rent)}<small>/ month</small></strong>
		</section>{/if}
	<section class="stat-grid">
		<article>
			<span class="stat-icon amber">!</span><small>Outstanding</small><strong
				>{money(data.summary.outstanding)}</strong
			>
			<p>{data.summary.overdue} overdue charge{data.summary.overdue === 1 ? '' : 's'}</p>
		</article>
		<article>
			<span class="stat-icon green">RM</span><small>Total confirmed</small><strong
				>{money(data.summary.paid_total)}</strong
			>
			<p>Across your rent history</p>
		</article>
		<article>
			<span class="stat-icon coral">!</span><small>Open issues</small><strong
				>{data.summary.open_issues}</strong
			>
			<p>Waiting for resolution</p>
		</article>
	</section>
	<section class="dashboard-grid">
		<article class="panel table-panel">
			<div class="panel-head">
				<div>
					<p class="eyebrow">Recent</p>
					<h2>Payment activity</h2>
				</div>
				<a href="/app/tenant/payments">View all</a>
			</div>
			{#each data.recent as payment}<div class="simple-row">
					<div>
						<strong>{payment.property_name} / {payment.unit_label}</strong><small
							>{new Date(payment.paid_at).toLocaleDateString('en-MY')}</small
						>
					</div>
					<b>{money(payment.amount)}</b><em class={`badge ${payment.status}`}>{payment.status}</em>
				</div>{:else}<div class="empty-state">
					<span aria-hidden="true">+</span>
					<h3>No payment history</h3>
					<p>Declare a payment when you have made your first transfer.</p>
				</div>{/each}
		</article>
		<article class="panel quick-panel">
			<div class="panel-head">
				<div>
					<p class="eyebrow">Shortcuts</p>
					<h2>What do you need?</h2>
				</div>
			</div>
			<div class="quick-links">
				<a href="/app/tenant/payments"
					><span aria-hidden="true">+</span>
					<p><strong>Declare a payment</strong><small>Add a bank reference or receipt</small></p>
					<b aria-hidden="true">-&gt;</b></a
				><a href="/app/tenant/issues"
					><span>!</span>
					<p><strong>Report maintenance</strong><small>Tell your landlord what is wrong</small></p>
					<b aria-hidden="true">-&gt;</b></a
				>
			</div>
		</article>
	</section>
	{#if !data.homes.length}<section class="empty-state panel">
			<span aria-hidden="true">+</span>
			<h2>No tenancy linked yet</h2>
			<p>Ask your landlord for a secure JomRent invitation link.</p>
		</section>{/if}
</main>
