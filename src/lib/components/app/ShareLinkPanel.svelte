<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Copy, Check, Share2, QrCode } from '@lucide/svelte';

	interface Props {
		url: string;
		/** Used as the title in the native share sheet. */
		title?: string;
	}

	let { url, title }: Props = $props();

	let copied = $state(false);
	let canNativeShare = $state(false);
	let showQr = $state(false);
	let qrDataUrl = $state<string | null>(null);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		canNativeShare = typeof navigator.share === 'function';
		return () => clearTimeout(copiedTimer);
	});

	$effect(() => {
		if (!showQr || !url) return;
		let cancelled = false;
		// Dark modules on a white quiet zone scan reliably in both themes
		// Loaded on demand: only needed in the browser, and keeps qrcode out of the initial bundle
		import('qrcode')
			.then(({ default: QRCode }) => QRCode.toDataURL(url, { margin: 2, width: 384, errorCorrectionLevel: 'M' }))
			.then((value) => {
				if (!cancelled) qrDataUrl = value;
			})
			.catch(() => {
				if (!cancelled) qrDataUrl = null;
			});
		return () => {
			cancelled = true;
		};
	});

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => (copied = false), 2000);
		} catch {
			toast.error($t('ux.share.copyFailed'));
		}
	}

	async function nativeShare() {
		try {
			await navigator.share({ title, url });
		} catch (e) {
			// AbortError = the user closed the share sheet
			if (!(e instanceof DOMException && e.name === 'AbortError')) await copy();
		}
	}
</script>

<div class="space-y-4">
	<div class="flex items-center gap-2">
		<Input value={url} readonly class="flex-1" aria-label={$t('common.copyUrl')} onfocus={(e) => e.currentTarget.select()} />
		<Button variant={copied ? 'default' : 'outline'} onclick={copy} class="min-w-28 gap-2" aria-live="polite">
			{#if copied}
				<Check class="h-4 w-4" aria-hidden="true" />
				{$t('ux.share.copied')}
			{:else}
				<Copy class="h-4 w-4" aria-hidden="true" />
				{$t('ux.share.copy')}
			{/if}
		</Button>
	</div>

	<div class="flex flex-wrap gap-2">
		{#if canNativeShare}
			<Button onclick={nativeShare} class="gap-2">
				<Share2 class="h-4 w-4" aria-hidden="true" />
				{$t('ux.share.shareVia')}
			</Button>
		{/if}
		<Button variant="outline" onclick={() => (showQr = !showQr)} aria-expanded={showQr} class="gap-2">
			<QrCode class="h-4 w-4" aria-hidden="true" />
			{showQr ? $t('ux.share.hideQr') : $t('ux.share.showQr')}
		</Button>
	</div>

	{#if showQr && qrDataUrl}
		<div class="flex flex-col items-center gap-2">
			<img
				src={qrDataUrl}
				alt={$t('ux.share.qrAlt')}
				width="384"
				height="384"
				class="h-48 w-48 rounded-xl bg-white p-1 sm:h-56 sm:w-56"
			/>
			<p class="text-xs text-muted-foreground">{$t('ux.share.qrHint')}</p>
		</div>
	{/if}
</div>
