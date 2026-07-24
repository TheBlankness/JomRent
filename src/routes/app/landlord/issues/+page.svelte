<script lang="ts">
	let { data, form } = $props();
	let selected = $state<any | null>(null);
	const money = (v: any) =>
		v
			? new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(Number(v))
			: '-';
</script>

<svelte:head><title>Maintenance issues - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Maintenance</p>
			<h1>Issues & damage</h1>
			<p>Keep reports, ownership, costs and resolution history together.</p>
		</div>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	<div class="issue-board">
		{#each ['open', 'acknowledged', 'in_progress', 'resolved'] as status}<section>
				<div class="board-head">
					<strong>{status.replaceAll('_', ' ')}</strong><span
						>{data.issues.filter((i: any) => i.status === status).length}</span
					>
				</div>
				{#each data.issues.filter((i: any) => i.status === status) as issue}<button
						class="issue-card"
						onclick={() => (selected = issue)}
						><div>
							<em class={`priority ${issue.priority}`}>{issue.priority}</em><small
								>{issue.type}</small
							>
						</div>
						<h3>{issue.title}</h3>
						<p>{issue.description}</p>
						<footer>
							<span>{issue.property_name} / {issue.unit_label || 'Common area'}</span><strong
								>{issue.reporter_name}</strong
							>
						</footer></button
					>{/each}
			</section>{/each}
	</div>
	{#if selected}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (selected = null)}></button>
			<form class="modal stack" method="POST" action="?/update">
				<input name="reportId" type="hidden" value={selected.id} />
				<div class="modal-head">
					<div>
						<p class="eyebrow">Issue details</p>
						<h2>{selected.title}</h2>
					</div>
					<button type="button" onclick={() => (selected = null)}>Close</button>
				</div>
				<p class="modal-copy">{selected.description}</p>
				<div class="review-summary">
					<span><small>Reporter</small><strong>{selected.reporter_name}</strong></span><span
						><small>Home</small><strong
							>{selected.property_name} / {selected.unit_label || 'Common'}</strong
						></span
					><span><small>Actual cost</small><strong>{money(selected.actual_cost)}</strong></span>
				</div>
				<div class="form-grid">
					<label
						><span>Status</span><select name="status" value={selected.status}
							><option value="open">Open</option><option value="acknowledged">Acknowledged</option
							><option value="in_progress">In progress</option><option value="resolved"
								>Resolved</option
							><option value="closed">Closed</option></select
						></label
					><label
						><span>Assigned to</span><input
							name="assignedTo"
							value={selected.assigned_to || ''}
						/></label
					>
				</div>
				<label
					><span>Actual cost</span><input
						name="actualCost"
						type="number"
						min="0"
						step="0.01"
						value={selected.actual_cost || ''}
					/></label
				><label><span>Update note</span><textarea name="note" rows="3"></textarea></label><button
					class="button primary full">Save update</button
				>
			</form>
		</div>{/if}
</main>
