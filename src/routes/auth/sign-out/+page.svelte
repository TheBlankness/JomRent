<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { getAuthClient } from '$lib/auth/client';

	onMount(async () => {
		await getAuthClient().signOut();
		await goto('/', { invalidateAll: true });
	});
</script>

<svelte:head><title>Signing out - JomRent</title></svelte:head>
<p class="muted center">Signing you out securely...</p>
