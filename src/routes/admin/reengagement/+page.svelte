<script lang="ts">
	import Tip from '$lib/components/app/Tip.svelte';
	import { onMount, onDestroy } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { translateError } from '$lib/utils/translate-error';
	import {
		getReengagementPreview,
		queueReengagement,
		getReengagementStatus,
		sendReengagementTestEmail,
		type ReengagementPreview,
		type ReengagementStatus,
		type ReengagementRecipientStatus
	} from '$lib/api/reengagement';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Card from '$lib/components/ui/card';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Table from '$lib/components/ui/table';
	import * as Tabs from '$lib/components/ui/tabs';
	import { toast } from 'svelte-sonner';
	import { MailCheck, RefreshCw, Send, Loader2, FlaskConical } from '@lucide/svelte';

	const STATUS_POLL_MS = 30_000;

	let preview = $state<ReengagementPreview | null>(null);
	let status = $state<ReengagementStatus | null>(null);
	let isLoadingPreview = $state(true);
	let previewError = $state(false);

	// The date input works in local time at minute precision. Until the admin edits it we keep
	// the exact server value, so what gets queued is exactly what the preview showed.
	let sinceInput = $state('');
	let sinceEdited = $state(false);

	let previewLanguage = $state<'sv' | 'en'>('sv');
	let confirmOpen = $state(false);
	let isQueueing = $state(false);
	let isSendingTest = $state(false);
	let pollTimer: ReturnType<typeof setInterval> | undefined;

	const fmt = (value: string) => formatDateTime(value, $locale ?? 'sv');

	function toLocalInput(iso: string): string {
		const d = new Date(iso);
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function effectiveSinceIso(): string | undefined {
		if (sinceEdited && sinceInput) return new Date(sinceInput).toISOString();
		return preview?.since;
	}

	async function loadPreview(useDefault = false) {
		isLoadingPreview = true;
		previewError = false;
		const result = await getReengagementPreview(useDefault ? undefined : effectiveSinceIso());
		if (result.success) {
			preview = result.data;
			sinceInput = toLocalInput(result.data.since);
			sinceEdited = false;
		} else {
			previewError = true;
			toast.error($t('admin.reengagement.loadError'), { description: translateError(result.error) });
		}
		isLoadingPreview = false;
	}

	async function loadStatus() {
		const result = await getReengagementStatus();
		if (result.success) {
			status = result.data;
		} else {
			toast.error($t('admin.reengagement.status.loadError'), { description: translateError(result.error) });
		}
	}

	async function handleQueue() {
		const since = effectiveSinceIso();
		if (!since) return;
		isQueueing = true;
		const result = await queueReengagement(since);
		isQueueing = false;
		confirmOpen = false;
		if (result.success) {
			toast.success($t('admin.reengagement.send.queued', { values: { count: result.data.queued } }));
			await Promise.all([loadStatus(), loadPreview()]);
		} else {
			toast.error($t('admin.reengagement.send.error'), { description: translateError(result.error) });
		}
	}

	async function handleTestEmail() {
		isSendingTest = true;
		const result = await sendReengagementTestEmail(previewLanguage);
		isSendingTest = false;
		if (result.success) {
			toast.success($t('admin.reengagement.test.sent', { values: { email: result.data.sentTo } }));
		} else {
			toast.error($t('admin.reengagement.test.error'), { description: translateError(result.error) });
		}
	}

	function statusVariant(s: ReengagementRecipientStatus): 'default' | 'secondary' | 'destructive' | 'outline' {
		switch (s) {
			case 'Sent':
				return 'default';
			case 'Failed':
				return 'destructive';
			case 'Skipped':
				return 'outline';
			default:
				return 'secondary';
		}
	}

	const activePreview = $derived(preview ? (previewLanguage === 'sv' ? preview.previewSv : preview.previewEn) : null);

	onMount(() => {
		loadPreview(true);
		loadStatus();
		// Keep progress fresh while the campaign is running
		pollTimer = setInterval(() => {
			if (status && status.queued > 0) loadStatus();
		}, STATUS_POLL_MS);
	});

	onDestroy(() => clearInterval(pollTimer));
</script>

<svelte:head>
	<title>{$t('admin.reengagement.pageTitle')}</title>
</svelte:head>

<div class="container max-w-5xl space-y-6 py-8">
	<div class="flex items-start gap-3">
		<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
			<MailCheck class="h-5 w-5 text-primary" aria-hidden="true" />
		</div>
		<div>
			<h1 class="text-2xl font-bold">{$t('admin.reengagement.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.reengagement.description')}</p>
		</div>
	</div>

	<!-- Recipients -->
	<Card.Root>
		<Card.Header>
			<Card.Title>{$t('admin.reengagement.recipients.title')}</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			<form
				class="flex flex-col gap-3 sm:flex-row sm:items-end"
				onsubmit={(e) => {
					e.preventDefault();
					loadPreview();
				}}
			>
				<div class="space-y-1.5">
					<Label for="since">{$t('admin.reengagement.recipients.sinceLabel')}</Label>
					<Input
						id="since"
						type="datetime-local"
						class="w-full sm:w-64"
						bind:value={sinceInput}
						oninput={() => (sinceEdited = true)}
					/>
				</div>
				<Button type="submit" variant="outline" disabled={isLoadingPreview} class="gap-2">
					<RefreshCw class="h-4 w-4 {isLoadingPreview ? 'animate-spin motion-reduce:animate-none' : ''}" aria-hidden="true" />
					{$t('admin.reengagement.recipients.refresh')}
				</Button>
			</form>

			{#if preview}
				<p class="text-sm text-muted-foreground">
					{#if preview.defaultSince}
						{$t('admin.reengagement.recipients.defaultExplanation', { values: { date: fmt(preview.defaultSince) } })}
					{:else}
						{$t('admin.reengagement.recipients.noDefault')}
					{/if}
				</p>
			{/if}

			{#if isLoadingPreview && !preview}
				<Skeleton class="h-24 w-full" />
			{:else if previewError && !preview}
				<div class="flex items-center justify-between rounded-md border border-destructive/40 p-4 text-sm">
					<span>{$t('admin.reengagement.loadError')}</span>
					<Button size="sm" variant="outline" onclick={() => loadPreview(true)}>
						{$t('admin.reengagement.recipients.refresh')}
					</Button>
				</div>
			{:else if preview}
				<div class="space-y-1" aria-live="polite">
					<p class="text-lg font-semibold">
						{$t('admin.reengagement.recipients.count', { values: { count: preview.count } })}
					</p>
					{#if preview.excludedWithoutSignupDate > 0}
						<p class="text-sm text-muted-foreground">
							{$t('admin.reengagement.recipients.excludedWithoutDate', { values: { count: preview.excludedWithoutSignupDate } })}
						</p>
					{/if}
					{#if preview.alreadyContacted > 0}
						<p class="text-sm text-muted-foreground">
							{$t('admin.reengagement.recipients.alreadyContacted', { values: { count: preview.alreadyContacted } })}
						</p>
					{/if}
				</div>

				{#if preview.sample.length === 0}
					<p class="text-sm text-muted-foreground">{$t('admin.reengagement.recipients.empty')}</p>
				{:else}
					<div>
						<h2 class="mb-2 text-sm font-medium">
							{$t('admin.reengagement.recipients.sampleTitle', { values: { count: preview.sample.length } })}
						</h2>
						<div class="overflow-x-auto rounded-md border">
							<Table.Root>
								<Table.Header>
									<Table.Row>
										<Table.Head>{$t('admin.reengagement.recipients.email')}</Table.Head>
										<Table.Head>{$t('admin.reengagement.recipients.signedUp')}</Table.Head>
										<Table.Head>{$t('admin.reengagement.recipients.language')}</Table.Head>
									</Table.Row>
								</Table.Header>
								<Table.Body>
									{#each preview.sample as candidate (candidate.userId)}
										<Table.Row>
											<Table.Cell class="max-w-[16rem] truncate">{candidate.email}</Table.Cell>
											<Table.Cell class="whitespace-nowrap">{fmt(candidate.signedUpOnUtc)}</Table.Cell>
											<Table.Cell class="uppercase">{candidate.language}</Table.Cell>
										</Table.Row>
									{/each}
								</Table.Body>
							</Table.Root>
						</div>
					</div>
				{/if}
			{/if}
		</Card.Content>
	</Card.Root>

	<!-- Email preview -->
	<Card.Root>
		<Card.Header>
			<Card.Title>{$t('admin.reengagement.preview.title')}</Card.Title>
			<Card.Description>{$t('admin.reengagement.preview.description')}</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-3">
			<Tabs.Root bind:value={previewLanguage}>
				<Tabs.List>
					<Tabs.Trigger value="sv">{$t('admin.reengagement.preview.swedish')}</Tabs.Trigger>
					<Tabs.Trigger value="en">{$t('admin.reengagement.preview.english')}</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
			{#if activePreview}
				<p class="text-sm">
					<span class="font-medium">{$t('admin.reengagement.preview.subject')}:</span>
					{activePreview.subject}
				</p>
				<!-- Sandboxed: the email HTML is rendered without scripts or same-origin access -->
				<iframe
					title={$t('admin.reengagement.preview.frameTitle')}
					sandbox=""
					srcdoc={activePreview.html}
					class="h-[640px] w-full rounded-md border bg-white"
				></iframe>
			{:else}
				<Skeleton class="h-[640px] w-full" />
			{/if}
		</Card.Content>
	</Card.Root>

	<!-- Test + send -->
	<div class="grid gap-6 md:grid-cols-2">
		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('admin.reengagement.test.title')}</Card.Title>
				<Card.Description>{$t('admin.reengagement.test.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				<Button variant="outline" class="gap-2" onclick={handleTestEmail} disabled={isSendingTest}>
					{#if isSendingTest}
						<Loader2 class="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
					{:else}
						<FlaskConical class="h-4 w-4" aria-hidden="true" />
					{/if}
					{$t('admin.reengagement.test.send')}
				</Button>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('admin.reengagement.send.confirmTitle')}</Card.Title>
				{#if preview}
					<Card.Description>
						{$t('admin.reengagement.status.pacing', {
							values: { batchSize: preview.batchSize, interval: preview.batchIntervalMinutes }
						})}
					</Card.Description>
				{/if}
			</Card.Header>
			<Card.Content>
				<Button
					class="gap-2"
					disabled={!preview || preview.count === 0 || isLoadingPreview}
					onclick={() => (confirmOpen = true)}
				>
					<Send class="h-4 w-4" aria-hidden="true" />
					{$t('admin.reengagement.send.button', { values: { count: preview?.count ?? 0 } })}
				</Button>
			</Card.Content>
		</Card.Root>
	</div>

	<!-- Status -->
	<Card.Root>
		<Card.Header>
			<Card.Title>{$t('admin.reengagement.status.title')}</Card.Title>
			{#if status?.nextBatchNotBeforeUtc}
				<Card.Description>
					{$t('admin.reengagement.status.nextBatch', { values: { time: fmt(status.nextBatchNotBeforeUtc) } })}
				</Card.Description>
			{/if}
		</Card.Header>
		<Card.Content class="space-y-4">
			{#if !status}
				<Skeleton class="h-20 w-full" />
			{:else}
				<dl class="grid grid-cols-2 gap-3 sm:grid-cols-5">
					{#each [
						['queued', status.queued],
						['sent', status.sent],
						['failed', status.failed],
						['skipped', status.skipped],
						['bonus', status.bonusCreditsGranted]
					] as [key, value] (key)}
						<div class="rounded-md border p-3">
							<dt class="text-xs text-muted-foreground">{$t(`admin.reengagement.status.${key}`)}</dt>
							<dd class="text-2xl font-semibold tabular-nums">{value}</dd>
						</div>
					{/each}
				</dl>

				{#if status.recipients.length === 0}
					<p class="text-sm text-muted-foreground">{$t('admin.reengagement.status.empty')}</p>
				{:else}
					<div class="overflow-x-auto rounded-md border">
						<Table.Root>
							<Table.Header>
								<Table.Row>
									<Table.Head>{$t('admin.reengagement.recipients.email')}</Table.Head>
									<Table.Head>{$t('admin.reengagement.status.title')}</Table.Head>
									<Table.Head>{$t('admin.reengagement.status.attempts')}</Table.Head>
									<Table.Head>{$t('admin.reengagement.status.bonusGranted')}</Table.Head>
									<Table.Head>{$t('admin.reengagement.status.queuedOn')}</Table.Head>
									<Table.Head>{$t('admin.reengagement.status.sentOn')}</Table.Head>
									<Table.Head>{$t('admin.reengagement.status.error')}</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each status.recipients as r (r.userId)}
									<Table.Row>
										<Table.Cell class="max-w-[14rem] truncate">{r.email}</Table.Cell>
										<Table.Cell>
											<Badge variant={statusVariant(r.status)}>
												{$t(`admin.reengagement.status.statusLabel.${r.status}`)}
											</Badge>
										</Table.Cell>
										<Table.Cell class="tabular-nums">{r.attempts}</Table.Cell>
										<Table.Cell>
											{r.bonusCreditGranted ? $t('admin.reengagement.status.yes') : $t('admin.reengagement.status.no')}
										</Table.Cell>
										<Table.Cell class="whitespace-nowrap">{fmt(r.queuedOnUtc)}</Table.Cell>
										<Table.Cell class="whitespace-nowrap">{r.sentOnUtc ? fmt(r.sentOnUtc) : '–'}</Table.Cell>
										<Table.Cell class="max-w-[16rem] text-muted-foreground">
											<Tip content={r.lastError} class="max-w-full">
												<span class="truncate">{r.lastError ?? '–'}</span>
											</Tip>
										</Table.Cell>
									</Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</div>
				{/if}
			{/if}
		</Card.Content>
	</Card.Root>
</div>

<Dialog.Root bind:open={confirmOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.reengagement.send.confirmTitle')}</Dialog.Title>
			{#if preview}
				<Dialog.Description>
					{$t('admin.reengagement.send.confirmBody', {
						values: {
							count: preview.count,
							days: preview.tokenValidityDays,
							batchSize: preview.batchSize,
							interval: preview.batchIntervalMinutes
						}
					})}
				</Dialog.Description>
			{/if}
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (confirmOpen = false)} disabled={isQueueing}>
				{$t('admin.reengagement.send.cancel')}
			</Button>
			<Button onclick={handleQueue} disabled={isQueueing} class="gap-2">
				{#if isQueueing}
					<Loader2 class="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
				{/if}
				{$t('admin.reengagement.send.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
