<script lang="ts">
	import { page } from '$app/state';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children, data } = $props();
	let showSiteChrome = $derived(
		!page.url.pathname.startsWith('/auth') &&
			!page.url.pathname.startsWith('/onboarding') &&
			!page.url.pathname.startsWith('/app')
	);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#102a2a" />
	<meta
		name="description"
		content="JomRent brings rent collection, property costs and tenant communication into one Malaysian rental workspace."
	/>
</svelte:head>

{#if showSiteChrome}
	<header class="site-header">
		<a class="brand" href="/" aria-label="JomRent home"
			><span class="brand-mark">J</span><span>JomRent</span></a
		>
		<nav aria-label="Main navigation">
			<a href="/#features">Features</a>
			<a href="/#how-it-works">How it works</a>
			{#if data.user}
				<a class="button small secondary" href="/app">Open dashboard</a>
			{:else}
				<a href="/auth/sign-up">Create account</a>
				<a class="button small primary" href="/auth/sign-in">Sign in</a>
			{/if}
		</nav>
	</header>
{/if}

{@render children()}
