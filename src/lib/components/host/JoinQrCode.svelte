<script lang="ts">
	import QRCode from 'qrcode';
	import { t } from '$lib/i18n';

	interface Props {
		url: string;
		class?: string;
	}

	let { url, class: className = '' }: Props = $props();

	let dataUrl = $state<string | null>(null);

	$effect(() => {
		const target = url;
		let cancelled = false;
		// Dark modules on a white quiet zone scan reliably in both themes
		QRCode.toDataURL(target, { margin: 2, width: 512, errorCorrectionLevel: 'M' })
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
	<img src={dataUrl} alt={$t('live.host.qrAlt')} class="rounded-xl bg-white {className}" width="512" height="512" />
{/if}
