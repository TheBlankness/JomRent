<script lang="ts">
	let { children } = $props();
</script>

<div class="auth-shell">
	<a class="brand auth-brand" href="/" aria-label="JomRent home">
		<span class="brand-mark">J</span>
		<span>JomRent</span>
	</a>
	<div class="auth-card">
		{@render children()}
	</div>
	<p class="auth-footer">Rental management, made for Malaysia.</p>
</div>
