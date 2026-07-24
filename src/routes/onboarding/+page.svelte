<script lang="ts">
	let { data, form } = $props();
	let role = $state<'landlord' | 'tenant'>(data.suggestedRole);
</script>

<svelte:head><title>Set up your workspace - JomRent</title></svelte:head>

<div class="onboarding-shell">
	<div class="onboarding-copy">
		<a class="brand" href="/"><span class="brand-mark">J</span><span>JomRent</span></a>
		<p class="eyebrow">One last step</p>
		<h1>Make JomRent yours.</h1>
		<p>Tell us how you will use the workspace. Your account stays protected by Neon Auth.</p>
		<ul class="feature-list">
			<li><span aria-hidden="true">+</span> Secure server-side permissions</li>
			<li><span aria-hidden="true">+</span> MYR-first rent and cost tracking</li>
			<li><span aria-hidden="true">+</span> A shared landlord-tenant record</li>
		</ul>
	</div>

	<div class="onboarding-card">
		<div class="role-picker">
			<button class:active={role === 'landlord'} type="button" onclick={() => (role = 'landlord')}>
				<strong>Landlord</strong><span>Create a property workspace</span>
			</button>
			<button class:active={role === 'tenant'} type="button" onclick={() => (role = 'tenant')}>
				<strong>Tenant</strong><span>Join or await a tenancy invite</span>
			</button>
		</div>

		{#if form?.message}<p class="form-message error">{form.message}</p>{/if}

		{#if role === 'landlord'}
			<form class="stack" method="POST" action="?/landlord">
				<label
					><span>Your name</span><input name="displayName" value={data.user.name} required /></label
				>
				<label
					><span>Phone number</span><input
						name="phone"
						type="tel"
						placeholder="+60 12-345 6789"
					/></label
				>
				<label
					><span>Organization name</span><input
						name="organizationName"
						required
						placeholder="Your rental business"
					/></label
				>
				<label
					><span>SSM / registration number <small>Optional</small></span><input
						name="registrationNumber"
					/></label
				>
				<button class="button primary full">Create landlord workspace</button>
			</form>
		{:else}
			<form class="stack" method="POST" action="?/tenant">
				<label
					><span>Your name</span><input name="displayName" value={data.user.name} required /></label
				>
				<label
					><span>Phone number</span><input
						name="phone"
						type="tel"
						placeholder="+60 12-345 6789"
					/></label
				>
				<div class="form-grid">
					<label
						><span>Emergency contact <small>Optional</small></span><input
							name="emergencyContactName"
						/></label
					>
					<label
						><span>Emergency phone <small>Optional</small></span><input
							name="emergencyContactPhone"
							type="tel"
						/></label
					>
				</div>
				<button class="button primary full">Open tenant workspace</button>
			</form>
		{/if}
	</div>
</div>
