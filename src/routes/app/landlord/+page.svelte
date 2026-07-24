<script lang="ts">
	let { data } = $props();
	const money = (value: string | number) =>
		new Intl.NumberFormat('en-MY', {
			style: 'currency',
			currency: 'MYR',
			maximumFractionDigits: 0
		}).format(Number(value));
	let collectionRate = $derived(
		Number(data.stats.billed)
			? Math.round((Number(data.stats.collected) / Number(data.stats.billed)) * 100)
			: 0
	);
</script>

<svelte:head><title>Landlord overview - JomRent</title></svelte:head>

<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Landlord workspace</p>
			<h1>Good to see you.</h1>
			<p>Here is what is happening across {data.access.organizationName}.</p>
		</div>
		<div class="header-actions">
			<a class="button secondary" href="/app/landlord/reports.csv">Export CSV</a><a
				class="button primary"
				href="/app/landlord/properties">Add property</a
			>
		</div>
	</header>
	<section class="stat-grid">
		<article>
			<span class="stat-icon green">RM</span><small>Collected this month</small><strong
				>{money(data.stats.collected)}</strong
			>
			<p>{collectionRate}% of current charges</p>
		</article>
		<article>
			<span class="stat-icon amber">!</span><small>Outstanding balance</small><strong
				>{money(data.stats.outstanding)}</strong
			>
			<p>Across active tenancies</p>
		</article>
		<article>
			<span class="stat-icon blue">#</span><small>Occupied units</small><strong
				>{data.stats.occupied}<em> / {data.stats.units}</em></strong
			>
			<p>{data.stats.properties} active properties</p>
		</article>
		<article>
			<span class="stat-icon coral">!</span><small>Open issues</small><strong
				>{data.stats.open_issues}</strong
			>
			<p>{money(data.stats.expenses)} costs this month</p>
		</article>
	</section>
	<section class="dashboard-grid">
		<article class="panel cash-panel">
			<div class="panel-head">
				<div>
					<p class="eyebrow">This month</p>
					<h2>Cash-flow snapshot</h2>
				</div>
				<span class:positive={Number(data.stats.collected) - Number(data.stats.expenses) >= 0}
					>{money(Number(data.stats.collected) - Number(data.stats.expenses))} net</span
				>
			</div>
			<div class="cash-bars">
				<div>
					<p><span>Collected</span><strong>{money(data.stats.collected)}</strong></p>
					<i><b style={`width:${Math.min(100, collectionRate)}%`}></b></i>
				</div>
				<div>
					<p><span>Property costs</span><strong>{money(data.stats.expenses)}</strong></p>
					<i
						><b
							class="cost"
							style={`width:${Math.min(100, Number(data.stats.collected) ? (Number(data.stats.expenses) / Number(data.stats.collected)) * 100 : 0)}%`}
						></b></i
					>
				</div>
			</div>
			<div class="cash-footer">
				<span><small>Billed</small><b>{money(data.stats.billed)}</b></span><span
					><small>Collection rate</small><b>{collectionRate}%</b></span
				><span
					><small>Net cash flow</small><b
						>{money(Number(data.stats.collected) - Number(data.stats.expenses))}</b
					></span
				>
			</div>
		</article>
		<article class="panel quick-panel">
			<div class="panel-head">
				<div>
					<p class="eyebrow">Shortcuts</p>
					<h2>Quick actions</h2>
				</div>
			</div>
			<div class="quick-links">
				<a href="/app/landlord/tenancies"
					><span aria-hidden="true">+</span>
					<p><strong>Create a tenancy</strong><small>Link a unit and invite a tenant</small></p>
					<b aria-hidden="true">-&gt;</b></a
				><a href="/app/landlord/payments"
					><span aria-hidden="true">+</span>
					<p><strong>Review payments</strong><small>Confirm declarations and receipts</small></p>
					<b aria-hidden="true">-&gt;</b></a
				><a href="/app/landlord/expenses"
					><span aria-hidden="true">+</span>
					<p><strong>Record a cost</strong><small>Tax, maintenance or repairs</small></p>
					<b aria-hidden="true">-&gt;</b></a
				>
			</div>
		</article>
	</section>
	<section class="panel aging-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Outstanding rent</p>
				<h2>Aging summary</h2>
			</div>
			<span>{money(data.stats.outstanding)} total</span>
		</div>
		<div class="aging-grid">
			<div><small>1-7 days</small><strong>{money(data.stats.aging_1_7)}</strong></div>
			<div><small>8-30 days</small><strong>{money(data.stats.aging_8_30)}</strong></div>
			<div><small>31+ days</small><strong>{money(data.stats.aging_31_plus)}</strong></div>
		</div>
	</section>
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Latest activity</p>
				<h2>Payment declarations</h2>
			</div>
			<a href="/app/landlord/payments">View all</a>
		</div>
		{#if data.recent.length}<div class="data-table">
				<div class="table-labels table-row">
					<span>Tenant</span><span>Home</span><span>Paid</span><span>Status</span><span>Amount</span
					>
				</div>
				{#each data.recent as payment}<div class="table-row">
						<span class="person-cell"
							><i>{payment.tenant_name.slice(0, 2).toUpperCase()}</i><b>{payment.tenant_name}</b
							></span
						><span>{payment.property_name} / {payment.unit_label}</span><span
							>{new Date(payment.paid_at).toLocaleDateString('en-MY')}</span
						><span><em class={`badge ${payment.status}`}>{payment.status}</em></span><span
							><strong>{money(payment.amount)}</strong></span
						>
					</div>{/each}
			</div>{:else}<div class="empty-state">
				<span aria-hidden="true">+</span>
				<h3>No payments yet</h3>
				<p>Payment declarations will appear here as tenants submit them.</p>
			</div>{/if}
	</section>
</main>
