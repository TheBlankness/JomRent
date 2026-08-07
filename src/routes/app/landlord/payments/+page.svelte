<script lang="ts">
	import QrScanner from 'qr-scanner';
	import PaymentQr from '$lib/components/PaymentQr.svelte';

	let { data, form } = $props();
	let review = $state<any | null>(null);
	let qrOpen = $state(false);
	let qrPayload = $state('');
	let qrMessage = $state('');

	async function decodeQr(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		qrPayload = '';
		qrMessage = '';
		if (!file) return;
		try {
			const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
			qrPayload = result.data;
			qrMessage = 'QR decoded. Only its payment data will be saved.';
		} catch {
			qrMessage = 'We could not read a QR code from that image.';
		}
	}

	const money = (v: string | number) =>
		new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(Number(v));
</script>

<svelte:head><title>Payments - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Rent collection</p>
			<h1>Payments</h1>
			<p>Generate monthly charges and review every declaration against the rent ledger.</p>
		</div>
		<div class="header-actions">
			<button class="button secondary" type="button" onclick={() => (qrOpen = true)}
				>Configure payment QR</button
			>
			<form method="POST" action="?/generate">
				<button class="button primary">Generate this month</button>
			</form>
		</div>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	<section class="panel qr-summary">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Pay instructions</p>
				<h2>Active payment QR</h2>
			</div>
			<button class="text-button" type="button" onclick={() => (qrOpen = true)}>Edit</button>
		</div>
		{#if data.qrConfigs.length}
			<div class="qr-config-grid">
				{#each data.qrConfigs as config}<article>
						<div class="qr-thumb">
							<PaymentQr
								payload={config.qrPayload}
								label={`Payment QR for ${config.accountName}`}
							/>
						</div>
						<div>
							<strong>{config.accountName}</strong><small
								>{config.provider} / {config.propertyName ?? 'All properties'}</small
							>
						</div>
					</article>{/each}
			</div>
		{:else}<p class="inline-empty">
				Add DuitNow or bank QR instructions so tenants know where to pay.
			</p>{/if}
	</section>
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Needs attention</p>
				<h2>Payment declarations</h2>
			</div>
			<span>{data.payments.filter((p: any) => p.status === 'pending').length} pending</span>
		</div>
		{#if data.payments.length}<div class="data-table payment-table">
				<div class="table-labels table-row">
					<span>Tenant</span><span>Home</span><span>Paid</span><span>Reference</span><span
						>Amount</span
					><span>Status</span>
				</div>
				{#each data.payments as payment}<button
						class="clickable table-row"
						onclick={() => (review = payment)}
						><span class="person-cell"
							><i>{payment.tenant_name.slice(0, 2).toUpperCase()}</i><b>{payment.tenant_name}</b
							></span
						><span><strong>{payment.property_name}</strong><small>{payment.unit_label}</small></span
						><span>{new Date(payment.paid_at).toLocaleDateString('en-MY')}</span><span
							>{payment.reference || 'Not provided'}</span
						><span><strong>{money(payment.amount)}</strong></span><span
							><em class={`badge ${payment.status}`}>{payment.status}</em></span
						></button
					>{/each}
			</div>{:else}<div class="empty-state">
				<span aria-hidden="true">+</span>
				<h3>No payment declarations</h3>
				<p>Tenant submissions will appear here for review.</p>
			</div>{/if}
	</section>
	<section class="panel table-panel">
		<div class="panel-head">
			<div>
				<p class="eyebrow">Rent ledger</p>
				<h2>Monthly charges</h2>
			</div>
		</div>
		{#if data.charges.length}<div class="data-table charge-table">
				<div class="table-labels table-row">
					<span>Home</span><span>Tenant</span><span>Period</span><span>Due</span><span>Paid</span
					><span>Status</span>
				</div>
				{#each data.charges as charge}<div class="table-row">
						<span><strong>{charge.property_name}</strong><small>{charge.unit_label}</small></span
						><span>{charge.tenant_name || 'Awaiting tenant'}</span><span
							>{new Date(charge.period).toLocaleDateString('en-MY', {
								month: 'short',
								year: 'numeric'
							})}</span
						><span>{money(charge.total_due)}</span><span>{money(charge.amount_paid)}</span><span
							><em class={`badge ${charge.status}`}>{charge.status}</em></span
						>
					</div>{/each}
			</div>{:else}<div class="inline-empty">
				Generate rent charges for active tenancies to start the ledger.
			</div>{/if}
	</section>
	{#if qrOpen}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (qrOpen = false)} aria-label="Close"></button>
			<div class="modal stack">
				<div class="modal-head">
					<div>
						<p class="eyebrow">Payment instructions</p>
						<h2>Configure payment QR</h2>
					</div>
					<button type="button" onclick={() => (qrOpen = false)}>Close</button>
				</div>
				<form class="stack" method="POST" action="?/saveQr">
					<label
						><span>Applies to</span><select name="propertyId"
							><option value="">All properties</option>{#each data.properties as property}<option
									value={property.id}>{property.name}</option
								>{/each}</select
						></label
					>
					<div class="form-grid">
						<label
							><span>Provider</span><input name="provider" required placeholder="DuitNow" /></label
						><label><span>Account name</span><input name="accountName" required /></label>
					</div>
					<label>
						<span>QR image <small>Decoded in your browser; the image is never uploaded</small></span
						>
						<input type="file" accept="image/*" required onchange={decodeQr} />
					</label>
					<input type="hidden" name="qrPayload" value={qrPayload} />
					{#if qrMessage}
						<p class:success={Boolean(qrPayload)} class="form-message" role="status">{qrMessage}</p>
					{/if}
					{#if qrPayload}
						<div class="qr-upload-preview">
							<PaymentQr payload={qrPayload} label="Decoded payment QR preview" />
							<p>
								<strong>Ready to save</strong>
								<small>The QR will be regenerated from this decoded payment data.</small>
							</p>
						</div>
					{/if}
					<div class="form-actions">
						<button class="button secondary" type="button" onclick={() => (qrOpen = false)}
							>Cancel</button
						><button class="button primary" type="submit" disabled={!qrPayload}>Save QR</button>
					</div>
				</form>
			</div>
		</div>{/if}
	{#if review}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (review = null)} aria-label="Close"></button>
			<div class="modal stack">
				<div class="modal-head">
					<div>
						<p class="eyebrow">Payment review</p>
						<h2>{money(review.amount)}</h2>
					</div>
					<button onclick={() => (review = null)}>Close</button>
				</div>
				<div class="review-summary">
					<span><small>Tenant</small><strong>{review.tenant_name}</strong></span><span
						><small>Home</small><strong>{review.property_name} / {review.unit_label}</strong></span
					><span><small>Method</small><strong>{review.method}</strong></span><span
						><small>Reference</small><strong>{review.reference || 'Not provided'}</strong></span
					>
				</div>
				{#if review.receipt_url}<a
						class="button secondary full"
						href={review.receipt_url}
						target="_blank">Open receipt</a
					>{/if}{#if review.status === 'pending'}<form class="stack" method="POST">
						<input type="hidden" name="paymentId" value={review.id} /><label
							><span>Review note <small>Optional</small></span><textarea name="note" rows="3"
							></textarea></label
						>
						<div class="form-actions">
							<button class="button danger" formaction="?/reject">Reject</button><button
								class="button primary"
								formaction="?/confirm">Confirm payment</button
							>
						</div>
					</form>{/if}
			</div>
		</div>{/if}
</main>
