<script lang="ts">
	let { data, form } = $props();
	const previous = (name: string, fallback = '') => String(form?.values?.[name] ?? fallback);
</script>

<svelte:head><title>Create tenancy - JomRent</title></svelte:head>

<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Rental terms</p>
			<h1>Create tenancy</h1>
			<p>Assign a vacant unit and set the rent, deposit, due date, and late-fee terms.</p>
		</div>
		<a class="button secondary" href="/app/landlord/tenancies">Back to tenancies</a>
	</header>

	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}

	{#if data.units.length}
		<section class="panel settings-panel">
			<form class="stack" method="POST">
				<label>
					<span>Unit</span>
					<select name="unitId" required>
						<option value="">Choose a vacant unit</option>
						{#each data.units as unit}
							<option value={unit.id} selected={previous('unitId') === unit.id}
								>{unit.property_name} / {unit.label} - RM {Number(unit.monthly_rent).toLocaleString(
									'en-MY'
								)}/month</option
							>
						{/each}
					</select>
				</label>
				<div class="form-grid">
					<label>
						<span>Start date</span>
						<input name="startDate" type="date" value={previous('startDate')} required />
					</label>
					<label>
						<span>End date <small>Optional</small></span>
						<input name="endDate" type="date" value={previous('endDate')} />
					</label>
				</div>
				<div class="form-grid">
					<label>
						<span>Monthly rent</span>
						<input
							name="monthlyRent"
							type="number"
							step="0.01"
							min="1"
							value={previous('monthlyRent')}
							required
						/>
					</label>
					<label>
						<span>Security deposit</span>
						<input
							name="securityDeposit"
							type="number"
							step="0.01"
							min="0"
							value={previous('securityDeposit', '0')}
							required
						/>
					</label>
				</div>
				<div class="form-grid">
					<label>
						<span>Due day (1-28)</span>
						<input
							name="dueDay"
							type="number"
							min="1"
							max="28"
							value={previous('dueDay', '1')}
							required
						/>
					</label>
					<label>
						<span>Grace days</span>
						<input
							name="graceDays"
							type="number"
							min="0"
							max="30"
							value={previous('graceDays', '0')}
							required
						/>
					</label>
				</div>
				<div class="form-grid">
					<label>
						<span>Late fee</span>
						<select name="lateFeeType">
							<option value="none" selected={previous('lateFeeType', 'none') === 'none'}
								>None</option
							>
							<option value="fixed" selected={previous('lateFeeType') === 'fixed'}>Fixed MYR</option
							>
							<option value="percentage" selected={previous('lateFeeType') === 'percentage'}
								>Percentage</option
							>
						</select>
					</label>
					<label>
						<span>Late fee value</span>
						<input
							name="lateFeeValue"
							type="number"
							min="0"
							step="0.01"
							value={previous('lateFeeValue', '0')}
						/>
					</label>
				</div>
				<div class="form-actions">
					<a class="button secondary" href="/app/landlord/tenancies">Cancel</a>
					<button class="button primary" type="submit">Create tenancy</button>
				</div>
			</form>
		</section>
	{:else}
		<section class="panel empty-state">
			<span aria-hidden="true">+</span>
			<h2>No vacant units available</h2>
			<p>Add a unit or finish a current tenancy before creating another one.</p>
			<a class="button primary" href="/app/landlord/properties">Manage properties</a>
		</section>
	{/if}
</main>
