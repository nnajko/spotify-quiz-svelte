<script lang="ts">
	import { t } from '$lib/i18n';

	interface Props {
		url: string;
		class?: string;
		/** Accessible description; defaults to the player join text. */
		alt?: string;
	}

	let { url, class: className = '', alt }: Props = $props();

	let dataUrl = $state<string | null>(null);

	$effect(() => {
		const target = url;
		let cancelled = false;
		// Dark modules on a white quiet zone scan reliably in both themes
		// Loaded on demand: only needed in the browser, and keeps qrcode out of the initial bundle
		import('qrcode')
			.then(({ default: QRCode }) => QRCode.toDataURL(target, { margin: 2, width: 512, errorCorrectionLevel: 'M' }))
			.then((value) => {
				if (!cancelled) dataUrl = value;
			})
			.catch(() => {
				if (!cancelled) dataUrl = null;
			});
		return () => {
			cancelled = true;
		};
	});
</script>

{#if dataUrl}
	<img src={dataUrl} alt={alt ?? $t('live.host.qrAlt')} class="rounded-xl bg-white {className}" width="512" height="512" />
{/if}
