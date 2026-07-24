<script lang="ts">
	let { data, form } = $props();
	let open = $state(false);
</script>

<svelte:head><title>My maintenance reports - JomRent</title></svelte:head>
<main class="workspace-page">
	<header class="page-header">
		<div>
			<p class="eyebrow">Your home</p>
			<h1>Maintenance & damage</h1>
			<p>Report an issue and follow every update through resolution.</p>
		</div>
		<button class="button primary" disabled={!data.homes.length} onclick={() => (open = true)}
			>Report issue</button
		>
	</header>
	{#if form?.message}<p class="toast-message">{form.message}</p>{/if}
	<section class="issue-list">
		{#each data.issues as issue}<article>
				<div class="issue-top">
					<span class={`priority ${issue.priority}`}>{issue.priority}</span><em
						class={`badge ${issue.status}`}>{issue.status.replaceAll('_', ' ')}</em
					>
				</div>
				<h2>{issue.title}</h2>
				<p>{issue.description}</p>
				<footer>
					<span>{issue.property_name} / {issue.unit_label}</span><small
						>{new Date(issue.created_at).toLocaleDateString('en-MY')}</small
					>
				</footer>
			</article>{:else}<div class="empty-state panel">
				<span>!</span>
				<h2>No issues reported</h2>
				<p>When something needs attention, create a clear report here.</p>
			</div>{/each}
	</section>
	{#if open}<div class="modal-wrap">
			<button class="modal-backdrop" onclick={() => (open = false)}></button>
			<form class="modal stack" method="POST" action="?/create">
				<div class="modal-head">
					<div>
						<p class="eyebrow">New report</p>
						<h2>What needs attention?</h2>
					</div>
					<button type="button" onclick={() => (open = false)}>Close</button>
				</div>
				<label
					><span>Home</span><select name="tenancyId"
						>{#each data.homes as home}<option value={home.tenancyId}>Unit {home.label}</option
							>{/each}</select
					></label
				>
				<div class="form-grid">
					<label
						><span>Type</span><select name="type"
							><option value="maintenance">Maintenance</option><option value="damage">Damage</option
							></select
						></label
					><label
						><span>Priority</span><select name="priority"
							><option value="low">Low</option><option value="normal">Normal</option><option
								value="high">High</option
							><option value="urgent">Urgent</option></select
						></label
					>
				</div>
				<label><span>Short title</span><input name="title" required /></label><label
					><span>Describe the issue</span><textarea name="description" rows="5" required
					></textarea></label
				><label
					><span>Photo URL <small>Optional until uploads are configured</small></span><input
						name="attachmentUrl"
						type="url"
					/></label
				><button class="button primary full">Send report</button>
			</form>
		</div>{/if}
</main>
