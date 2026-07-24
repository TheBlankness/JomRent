<script lang="ts">
	let { data, form } = $props();
	let open = $state(false);
	const money = (v: string | number) =>
		new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(Number(v));
	let total = $derived(data.costs.reduce((s: number, e: any) => s + Number(e.amount), 0));
</script>

<svelte:head><title>Expenses - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Property costs</p>
			<h1>Expenses</h1>
			<p>Record every ringgit spent to see net cash flow clearly.</p>
		</div>
		<button class="button primary" onclick={() => (open = true)}>Record expense</button>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	<section class="stat-grid compact">
		<article>
			<small>Total recorded</small><strong>{money(total)}</strong>
			<p>{data.costs.length} cost entries</p>
		</article>
		<article>
			<small>This month</small><strong
				>{money(
					data.costs
						.filter((e: any) => new Date(e.incurredOn).getMonth() === new Date().getMonth())
						.reduce((s: number, e: any) => s + Number(e.amount), 0)
				)}</strong
			>
			<p>Current calendar month</p>
		</article>
	</section>
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Cost ledger</p>
				<h2>All expenses</h2>
			</div>
		</div>
		{#if data.costs.length}<div class="data-table expense-table">
				<div class="table-labels table-row">
					<span>Date</span><span>Category</span><span>Property</span><span>Description</span><span
						>Amount</span
					>
				</div>
				{#each data.costs as cost}<div class="table-row">
						<span>{new Date(cost.incurredOn).toLocaleDateString('en-MY')}</span><span
							><em class="badge neutral">{cost.category.replaceAll('-', ' ')}</em></span
						><span>{cost.propertyName || 'Organization-wide'}</span><span
							><strong>{cost.description}</strong><small>{cost.vendor || ''}</small></span
						><span><strong>{money(cost.amount)}</strong></span>
					</div>{/each}
			</div>{:else}<div class="empty-state">
				<span aria-hidden="true">+</span>
				<h3>No expenses recorded</h3>
				<p>Add taxes, fees, repairs and other costs here.</p>
			</div>{/if}
	</section>
	{#if open}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (open = false)}></button>
			<form class="modal stack" method="POST" action="?/create">
				<div class="modal-head">
					<div>
						<p class="eyebrow">New cost</p>
						<h2>Record expense</h2>
					</div>
					<button type="button" onclick={() => (open = false)}>Close</button>
				</div>
				<div class="form-grid">
					<label
						><span>Category</span><select name="category"
							><option value="assessment-tax">Assessment tax</option><option value="quit-rent"
								>Quit rent</option
							><option value="maintenance-fee">Maintenance fee</option><option value="sinking-fund"
								>Sinking fund</option
							><option value="repair">Repair</option><option value="damage">Property damage</option
							><option value="insurance">Insurance</option><option value="other">Other</option
							></select
						></label
					><label><span>Date</span><input name="incurredOn" type="date" required /></label>
				</div>
				<label
					><span>Property</span><select name="propertyId"
						><option value="">Organization-wide</option>{#each data.properties as property}<option
								value={property.id}>{property.name}</option
							>{/each}</select
					></label
				>
				<div class="form-grid">
					<label
						><span>Amount (MYR)</span><input
							name="amount"
							type="number"
							min="0.01"
							step="0.01"
							required
						/></label
					><label><span>Vendor <small>Optional</small></span><input name="vendor" /></label>
				</div>
				<label
					><span>Description</span><textarea name="description" rows="3" required></textarea></label
				><label
					><span>Receipt URL <small>Optional</small></span><input
						name="receiptUrl"
						type="url"
					/></label
				><button class="button primary full">Save expense</button>
			</form>
		</div>{/if}
</main>
