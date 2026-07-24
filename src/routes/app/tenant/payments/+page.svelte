<script lang="ts">
	let { data, form } = $props();
	let open = $state(false);
	const money = (v: string | number) =>
		new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(Number(v));
</script>

<svelte:head><title>My payments - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Rent</p>
			<h1>Payments</h1>
			<p>Declare a transfer, attach a receipt and follow the review status.</p>
		</div>
		<button class="button primary" disabled={!data.homes.length} onclick={() => (open = true)}
			>Declare payment</button
		>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	{#if data.qrConfigs.length}<section class="panel qr-summary">
			<div class="panel-head">
				<div>
					<p class="eyebrow">Where to pay</p>
					<h2>Payment QR</h2>
				</div>
			</div>
			<div class="qr-config-grid">
				{#each data.qrConfigs as config}<article>
						<div class="qr-thumb">
							{#if config.qr_image_url}<img
									src={config.qr_image_url}
									alt={`Payment QR for ${config.account_name}`}
								/>{:else}<span>QR</span>{/if}
						</div>
						<div>
							<strong>{config.account_name}</strong><small
								>{config.provider} / {config.property_name}</small
							>{#if config.qr_payload}<code>{config.qr_payload}</code>{/if}
						</div>
					</article>{/each}
			</div>
			<p class="privacy-note">
				Always verify the account name before making a transfer. Then declare the payment below for
				landlord review.
			</p>
		</section>{/if}
	<section class="stat-grid compact">
		<article>
			<small>Total outstanding</small><strong
				>{money(
					data.charges.reduce(
						(sum: number, c: any) => sum + Number(c.total_due) - Number(c.amount_paid),
						0
					)
				)}</strong
			>
			<p>Across all charges</p>
		</article>
		<article>
			<small>Pending review</small><strong
				>{data.payments.filter((p: any) => p.status === 'pending').length}</strong
			>
			<p>Payment declarations</p>
		</article>
	</section>
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">History</p>
				<h2>Your declarations</h2>
			</div>
		</div>
		{#if data.payments.length}<div class="data-table charge-table">
				{#each data.payments as payment}<div class="table-row">
						<span><strong>{payment.property_name}</strong><small>{payment.unit_label}</small></span
						><span>{new Date(payment.paid_at).toLocaleDateString('en-MY')}</span><span
							>{payment.reference || payment.method}</span
						><span><strong>{money(payment.amount)}</strong></span><span
							><em class={`badge ${payment.status}`}>{payment.status}</em></span
						>
					</div>{/each}
			</div>{:else}<div class="empty-state">
				<span aria-hidden="true">+</span>
				<h3>No payments declared</h3>
				<p>Your history will appear here.</p>
			</div>{/if}
	</section>
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Ledger</p>
				<h2>Rent charges</h2>
			</div>
		</div>
		{#each data.charges as charge}<div class="ledger-line">
				<div>
					<strong
						>{new Date(charge.period).toLocaleDateString('en-MY', {
							month: 'long',
							year: 'numeric'
						})}</strong
					><small>{charge.property_name} / {charge.unit_label}</small>
				</div>
				<span
					><small>Due {new Date(charge.due_date).toLocaleDateString('en-MY')}</small><strong
						>{money(Number(charge.total_due) - Number(charge.amount_paid))}</strong
					></span
				><em class={`badge ${charge.status}`}>{charge.status}</em>
			</div>{/each}
	</section>
	{#if open}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (open = false)}></button>
			<form class="modal stack" method="POST" action="?/declare">
				<div class="modal-head">
					<div>
						<p class="eyebrow">Bank transfer</p>
						<h2>Declare payment</h2>
					</div>
					<button type="button" onclick={() => (open = false)}>Close</button>
				</div>
				<label
					><span>Tenancy</span><select name="tenancyId"
						>{#each data.homes as home}<option value={home.tenancyId}
								>{home.tenancyId.slice(0, 8)}</option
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
					><label><span>Paid at</span><input name="paidAt" type="datetime-local" required /></label>
				</div>
				<label
					><span>Payment method</span><select name="method"
						><option>Bank transfer</option><option>DuitNow</option><option>Cash deposit</option
						><option>Cash</option></select
					></label
				><label><span>Bank reference</span><input name="reference" /></label><label
					><span>Receipt URL <small>Optional until uploads are configured</small></span><input
						name="receiptUrl"
						type="url"
					/></label
				><button class="button primary full">Submit for review</button>
			</form>
		</div>{/if}
</main>
