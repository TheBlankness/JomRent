<script lang="ts">
	import QRCode from 'qrcode';

	let { payload, label = 'Payment QR code' } = $props<{ payload: string; label?: string }>();
	let canvas: HTMLCanvasElement;
	let failed = $state(false);

	$effect(() => {
		if (!canvas || !payload) return;
		failed = false;
		QRCode.toCanvas(canvas, payload, {
			width: 184,
			margin: 2,
			errorCorrectionLevel: 'M',
			color: { dark: '#102a27', light: '#ffffff' }
		}).catch(() => (failed = true));
	});
</script>

{#if failed}
	<span class="qr-error" role="img" aria-label={label}>QR unavailable</span>
{:else}
	<canvas bind:this={canvas} aria-label={label}></canvas>
{/if}
