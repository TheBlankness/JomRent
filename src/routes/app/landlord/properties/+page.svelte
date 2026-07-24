<script lang="ts">
	let { data, form } = $props();
	let propertyOpen = $state(false);
	let unitProperty = $state<string | null>(null);
	const money = (v: string | number) =>
		new Intl.NumberFormat('en-MY', {
			style: 'currency',
			currency: 'MYR',
			maximumFractionDigits: 0
		}).format(Number(v));
</script>

<svelte:head><title>Properties - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Portfolio</p>
			<h1>Properties & units</h1>
			<p>Keep each home, unit and asking rent in one place.</p>
		</div>
		<button class="button primary" onclick={() => (propertyOpen = true)}>Add property</button>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	{#if data.properties.length}<section class="property-grid">
			{#each data.properties as property}<article class="property-card">
					<div class="property-image"><span>{property.property_type}</span><i>Home</i></div>
					<div class="property-body">
						<div>
							<h2>{property.name}</h2>
							<p>{property.address}</p>
						</div>
						<div class="property-meta">
							<span><small>Units</small><strong>{property.units.length}</strong></span><span
								><small>Occupied</small><strong
									>{property.units.filter((u: any) => u.status === 'occupied').length}</strong
								></span
							><button class="button small secondary" onclick={() => (unitProperty = property.id)}
								>Add unit</button
							>
						</div>
						{#if property.units.length}<div class="unit-list">
								{#each property.units as unit}<a href="/app/landlord/tenancies"
										><span><i class={`dot ${unit.status}`}></i><strong>{unit.label}</strong></span
										><span>{unit.bedrooms} bed</span><span>{money(unit.monthlyRent)}</span><em
											class={`badge ${unit.status}`}>{unit.status}</em
										></a
									>{/each}
							</div>{:else}<div class="inline-empty">
								No units yet. Add the first rentable unit.
							</div>{/if}
					</div>
				</article>{/each}
		</section>{:else}<section class="empty-state panel">
			<span aria-hidden="true">+</span>
			<h2>Add your first property</h2>
			<p>Properties group units, tenancies, costs and reports.</p>
			<button class="button primary" onclick={() => (propertyOpen = true)}>Add property</button>
		</section>{/if}
	{#if propertyOpen}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (propertyOpen = false)} aria-label="Close"
			></button>
			<form class="modal stack" method="POST" action="?/createProperty">
				<div class="modal-head">
					<div>
						<p class="eyebrow">New record</p>
						<h2>Add a property</h2>
					</div>
					<button type="button" onclick={() => (propertyOpen = false)}>Close</button>
				</div>
				<label
					><span>Property name</span><input
						name="name"
						required
						placeholder="e.g. Residensi Harmoni"
					/></label
				><label
					><span>Type</span><select name="propertyType"
						><option value="residential">Residential</option><option value="commercial"
							>Commercial</option
						><option value="mixed-use">Mixed use</option></select
					></label
				><label><span>Address</span><input name="addressLine1" required /></label>
				<div class="form-grid">
					<label><span>City</span><input name="city" required /></label><label
						><span>State</span><input name="state" required /></label
					>
				</div>
				<label><span>Postcode</span><input name="postcode" required inputmode="numeric" /></label
				><button class="button primary full">Save property</button>
			</form>
		</div>{/if}
	{#if unitProperty}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (unitProperty = null)} aria-label="Close"
			></button>
			<form class="modal stack" method="POST" action="?/createUnit">
				<input type="hidden" name="propertyId" value={unitProperty} />
				<div class="modal-head">
					<div>
						<p class="eyebrow">New record</p>
						<h2>Add a unit</h2>
					</div>
					<button type="button" onclick={() => (unitProperty = null)}>Close</button>
				</div>
				<label
					><span>Unit label</span><input name="label" required placeholder="e.g. B-12-03" /></label
				>
				<div class="form-grid">
					<label
						><span>Bedrooms</span><input
							name="bedrooms"
							type="number"
							min="0"
							value="1"
							required
						/></label
					><label
						><span>Bathrooms</span><input
							name="bathrooms"
							type="number"
							min="0"
							step="0.5"
							value="1"
							required
						/></label
					>
				</div>
				<label
					><span>Monthly rent (MYR)</span><input
						name="monthlyRent"
						type="number"
						min="0"
						step="0.01"
						required
					/></label
				><label
					><span>Security deposit (MYR)</span><input
						name="securityDeposit"
						type="number"
						min="0"
						step="0.01"
						value="0"
						required
					/></label
				><button class="button primary full">Save unit</button>
			</form>
		</div>{/if}
</main>
