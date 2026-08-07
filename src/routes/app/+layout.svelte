<script lang="ts">
	import { page } from '$app/state';
	let { children, data } = $props();
	let menuOpen = $state(false);
	let admin = $derived(data.roles.includes('super_admin'));
	let landlord = $derived(data.roles.includes('landlord') || data.roles.includes('staff'));
	let tenant = $derived(data.roles.includes('tenant'));
	let tenantPortal = $derived(page.url.pathname.startsWith('/app/tenant'));
	let showLandlordNav = $derived(landlord && !tenantPortal);
	const navItems = $derived(
		admin
			? [
					['Users', '/app/admin'],
					['Settings', '/app/settings']
				]
			: showLandlordNav
				? [
						['Overview', '/app/landlord'],
						['Properties', '/app/landlord/properties'],
						['Tenancies', '/app/landlord/tenancies'],
						['Payments', '/app/landlord/payments'],
						['Expenses', '/app/landlord/expenses'],
						['Issues', '/app/landlord/issues'],
						['Notifications', '/app/settings']
					]
				: [
						['Overview', '/app/tenant'],
						['Payments', '/app/tenant/payments'],
						['Issues', '/app/tenant/issues'],
						['Notifications', '/app/settings']
					]
	);
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<div class="app-shell">
	<aside class:open={menuOpen} class="app-sidebar">
		<div class="sidebar-head">
			<a class="brand inverse" href="/app"><span class="brand-mark">J</span><span>JomRent</span></a>
			<button
				class="mobile-close"
				type="button"
				aria-label="Close menu"
				onclick={() => (menuOpen = false)}>Close</button
			>
		</div>
		{#if showLandlordNav && data.organization}
			<div class="workspace-switch">
				<small>Workspace</small><strong>{data.organization.organizationName}</strong><span
					>{data.organization.role}</span
				>
			</div>
		{:else if admin}
			<div class="workspace-switch">
				<small>Workspace</small><strong>System administration</strong><span>Super admin</span>
			</div>
		{:else}
			<div class="workspace-switch">
				<small>Workspace</small><strong>Tenant portal</strong><span>Personal</span>
			</div>
		{/if}
		<nav class="app-nav" aria-label="Workspace navigation">
			{#each navItems as item}
				<a
					class:active={page.url.pathname === item[1]}
					href={item[1]}
					onclick={() => (menuOpen = false)}><i>{item[0].slice(0, 1)}</i><span>{item[0]}</span></a
				>
			{/each}
		</nav>
		<div class="sidebar-bottom">
			{#if landlord && tenant && !admin}
				<a href={tenantPortal ? '/app/landlord' : '/app/tenant'}
					>Switch to {tenantPortal ? 'landlord workspace' : 'tenant portal'}</a
				>
			{/if}
			<a href="/auth/sign-out">Sign out</a>
			<div class="user-chip">
				<span>{data.user.name.slice(0, 2).toUpperCase()}</span>
				<p>
					<strong>{data.profile.displayName}</strong><small
						>{data.user.phoneNumber ?? data.profile.phone ?? data.user.email}</small
					>
				</p>
			</div>
		</div>
	</aside>
	{#if menuOpen}<button
			class="sidebar-backdrop"
			aria-label="Close menu"
			onclick={() => (menuOpen = false)}
		></button>{/if}
	<div class="app-content">
		<header class="mobile-app-header">
			<button type="button" aria-label="Open menu" onclick={() => (menuOpen = true)}>Menu</button>
			<a class="brand" href="/app"><span class="brand-mark">J</span><span>JomRent</span></a>
		</header>
		{@render children()}
	</div>
</div>
