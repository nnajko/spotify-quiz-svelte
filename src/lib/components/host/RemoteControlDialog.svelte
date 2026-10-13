<script lang="ts">
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import JoinQrCode from './JoinQrCode.svelte';
	import type { RemoteSessionInfo } from '$lib/live/remote-connection';
	import { RefreshCw, Smartphone, Unlink, CheckCircle2 } from '@lucide/svelte';

	interface Props {
		open: boolean;
		info: RemoteSessionInfo | null;
		remoteCount: number;
		busy?: boolean;
		onRefresh: () => void;
		onDisconnect: () => void;
	}

	let { open = $bindable(), info, remoteCount, busy = false, onRefresh, onDisconnect }: Props = $props();

	let now = $state(Date.now());

	$effect(() => {
		if (!open) return;
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	const remoteUrl = $derived(
		info && typeof window !== 'undefined' ? `${window.location.origin}/remote/${info.pairingToken}` : ''
	);
	const secondsLeft = $derived(info ? Math.max(0, Math.round((new Date(info.expiresAt).getTime() - now) / 1000)) : 0);
	const expired = $derived(info !== null && secondsLeft === 0);
	const countdown = $derived(`${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`);
</script>

<ResponsiveDialog
	bind:open
	class="sm:max-w-md"
	footerClass="gap-2 sm:justify-between"
	title={$t('remote.dialog.title')}
	description={$t('remote.dialog.description')}
>
	{#snippet titleIcon()}
		<Smartphone class="size-5 text-primary" />
	{/snippet}
	<div class="space-y-4">

		{#if remoteCount > 0}
			<div class="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm" role="status">
				<CheckCircle2 class="size-4 shrink-0 text-primary" />
				<span>{$t('remote.dialog.connected', { values: { count: remoteCount } })}</span>
			</div>
		{/if}

		{#if info}
			<div class="flex flex-col items-center gap-3">
				<div class="relative">
					<JoinQrCode
						url={remoteUrl}
						alt={$t('remote.dialog.qrAlt')}
						class="size-56 {expired ? 'opacity-20 blur-[2px]' : ''}"
					/>
					{#if expired}
						<div class="absolute inset-0 flex items-center justify-center">
							<Button onclick={onRefresh} disabled={busy}>
								<RefreshCw class="mr-2 size-4" />
								{$t('remote.dialog.newCode')}
							</Button>
						</div>
					{/if}
				</div>
				<p class="text-center text-sm text-muted-foreground" aria-live="polite">
					{#if expired}
						{$t('remote.dialog.expired')}
					{:else}
						{$t('remote.dialog.expiresIn', { values: { time: countdown } })}
					{/if}
				</p>
				<p class="max-w-full break-all text-center font-mono text-xs text-muted-foreground">{remoteUrl}</p>
				<p class="text-center text-xs text-muted-foreground">{$t('remote.dialog.privateHint')}</p>
			</div>
		{:else}
			<p class="text-center text-sm text-muted-foreground" role="status">{$t('remote.dialog.opening')}</p>
		{/if}

	</div>
	{#snippet footer()}
			{#if remoteCount > 0}
				<Button variant="outline" onclick={onDisconnect} disabled={busy}>
					<Unlink class="mr-2 size-4" />
					{$t('remote.dialog.disconnect')}
				</Button>
			{:else}
				<span></span>
			{/if}
			<div class="flex gap-2">
				{#if info && !expired}
					<Button variant="outline" onclick={onRefresh} disabled={busy}>
						<RefreshCw class="mr-2 size-4" />
						{$t('remote.dialog.newCode')}
					</Button>
				{/if}
				<Button onclick={() => (open = false)}>{$t('common.close')}</Button>
			</div>
	{/snippet}
</ResponsiveDialog>
