<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import * as Card from '$lib/components/ui/card';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Select from '$lib/components/ui/select';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Switch } from '$lib/components/ui/switch';
	import { Progress } from '$lib/components/ui/progress';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Empty from '$lib/components/ui/empty';
	import { FilePlus2, Gift, Loader2, Mail, Pause, Play, RotateCcw, Send, Square, Trash2, Users } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { translateError } from '$lib/utils/translate-error';
	import { EMPTY_MAILING, QUIZLAS_2_TEMPLATE } from '$lib/components/admin/mailing-template';
	import {
		changeMailingState,
		countMailingAudience,
		createMailing,
		deleteMailing,
		getMailing,
		getMailings,
		previewMailing,
		retryMailingFailures,
		sendMailingTest,
		startMailing,
		updateMailing,
		type MailingAudience,
		type MailingAudienceCount,
		type MailingDetail,
		type MailingDraft,
		type MailingStatus,
		type MailingSummary
	} from '$lib/api/mailings';

	const PREVIEW_DEBOUNCE_MS = 500;
	const POLL_MS = 5000;
	const AUDIENCES: MailingAudience[] = ['AllVerified', 'Paying', 'TestOnly'];

	let mailings = $state<MailingSummary[]>([]);
	let loading = $state(true);

	// Sheet: a draft being edited (editingId null = not saved yet) or a sent/sending mailing
	let open = $state(false);
	let editingId = $state<string | null>(null);
	let draft = $state<MailingDraft>({ ...EMPTY_MAILING });
	let savedJson = $state('');
	let detail = $state<MailingDetail | null>(null);
	let previewHtml = $state('');
	let previewSubject = $state('');
	let audienceCount = $state<MailingAudienceCount | null>(null);
	let busy = $state<string | null>(null);

	let previewTimer: ReturnType<typeof setTimeout> | null = null;
	let pollTimer: ReturnType<typeof setInterval> | null = null;

	const lang = $derived($locale ?? 'sv');
	const isDraft = $derived(detail === null || detail.summary.status === 'Draft');
	const dirty = $derived(JSON.stringify(draft) !== savedJson);
	const valid = $derived(draft.name.trim() !== '' && draft.subject.trim() !== '' && draft.body.trim() !== '');

	async function loadList() {
		const response = await getMailings();
		loading = false;
		if (response.success) mailings = response.data;
		else toast.error($t('admin.mailings.loadFailed'), { description: translateError(response.error) });
	}

	onMount(loadList);
	onDestroy(stopPolling);

	function formatDate(value: string | null) {
		return value ? new Date(value).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }) : '';
	}

	function statusVariant(status: MailingStatus): 'default' | 'secondary' | 'outline' | 'destructive' {
		if (status === 'Sending') return 'default';
		if (status === 'Cancelled') return 'destructive';
		if (status === 'Draft') return 'secondary';
		return 'outline';
	}

	function progressOf(s: MailingSummary) {
		const done = s.counts.sent + s.counts.failed + s.counts.skipped;
		return s.counts.total === 0 ? 0 : Math.round((done / s.counts.total) * 100);
	}

	function schedulePreview() {
		if (previewTimer) clearTimeout(previewTimer);
		previewTimer = setTimeout(refreshPreview, PREVIEW_DEBOUNCE_MS);
	}

	async function refreshPreview() {
		const response = await previewMailing({ subject: draft.subject, preheader: draft.preheader, body: draft.body });
		if (response.success) {
			previewHtml = response.data.html;
			previewSubject = response.data.subject;
		}
	}

	async function refreshAudience() {
		audienceCount = null;
		const response = await countMailingAudience(draft.audience);
		if (response.success) audienceCount = response.data;
	}

	function openDraft(source: MailingDraft) {
		stopPolling();
		editingId = null;
		detail = null;
		draft = { ...source };
		savedJson = '';
		open = true;
		void refreshPreview();
		void refreshAudience();
	}

	async function openMailing(summary: MailingSummary) {
		stopPolling();
		const response = await getMailing(summary.id);
		if (!response.success) {
			toast.error($t('admin.mailings.loadFailed'), { description: translateError(response.error) });
			return;
		}
		applyDetail(response.data);
		open = true;
		void refreshPreview();
		if (isDraft) void refreshAudience();
		startPollingIfNeeded();
	}

	function applyDetail(next: MailingDetail) {
		detail = next;
		editingId = next.summary.id;
		draft = {
			name: next.summary.name,
			subject: next.summary.subject,
			preheader: next.preheader,
			body: next.body,
			audience: next.summary.audience,
			grantBonusCredit: next.summary.grantBonusCredit
		};
		savedJson = JSON.stringify(draft);
	}

	function startPollingIfNeeded() {
		stopPolling();
		if (detail && (detail.summary.status === 'Sending' || detail.summary.status === 'Paused')) {
			pollTimer = setInterval(reloadDetail, POLL_MS);
		}
	}

	function stopPolling() {
		if (pollTimer) clearInterval(pollTimer);
		pollTimer = null;
	}

	async function reloadDetail() {
		if (!editingId) return;
		const response = await getMailing(editingId);
		if (response.success) {
			detail = response.data;
			const index = mailings.findIndex((m) => m.id === response.data.summary.id);
			if (index >= 0) mailings[index] = response.data.summary;
			if (response.data.summary.status !== 'Sending' && response.data.summary.status !== 'Paused') stopPolling();
		}
	}

	async function closeSheet() {
		if (isDraft && dirty && valid) {
			const discard = await askConfirm({
				title: $t('admin.mailings.discardTitle'),
				description: $t('admin.mailings.discardDescription'),
				confirmLabel: $t('admin.mailings.discardConfirm'),
				destructive: true
			});
			if (!discard) return;
		}
		stopPolling();
		open = false;
	}

	async function save(): Promise<string | null> {
		if (!valid) return null;
		busy = 'save';
		const response = editingId ? await updateMailing(editingId, draft) : await createMailing(draft);
		busy = null;
		if (!response.success) {
			toast.error($t('admin.mailings.saveFailed'), { description: translateError(response.error) });
			return null;
		}
		editingId = response.data.id;
		savedJson = JSON.stringify(draft);
		toast.success($t('admin.mailings.saved'));
		void loadList();
		return editingId;
	}

	async function sendTest() {
		const id = dirty || !editingId ? await save() : editingId;
		if (!id) return;
		busy = 'test';
		const response = await sendMailingTest(id);
		busy = null;
		if (response.success) toast.success($t('admin.mailings.testSent'));
		else toast.error($t('admin.mailings.testFailed'), { description: translateError(response.error) });
	}

	function estimate(count: number, info: MailingAudienceCount) {
		const available = Math.max(0, info.dailyLimit - info.sentLast24Hours);
		if (count <= available) {
			return $t('admin.mailings.estimateMinutes', { values: { minutes: Math.max(1, Math.ceil(count / info.perMinute)) } });
		}
		const days = 1 + Math.ceil((count - available) / info.dailyLimit);
		return $t('admin.mailings.estimateDays', { values: { days, daily: info.dailyLimit } });
	}

	async function start() {
		const id = dirty || !editingId ? await save() : editingId;
		if (!id) return;
		const count = await countMailingAudience(draft.audience);
		if (!count.success) return;
		if (count.data.count === 0) {
			toast.error($t('admin.mailings.noRecipients'));
			return;
		}
		const confirmed = await askConfirm({
			title: $t('admin.mailings.startTitle', { values: { count: count.data.count } }),
			description: [
				$t('admin.mailings.startDescription', { values: { audience: $t(`admin.mailings.audience.${draft.audience}`) } }),
				estimate(count.data.count, count.data),
				draft.grantBonusCredit ? $t('admin.mailings.startBonus', { values: { count: count.data.count } }) : ''
			]
				.filter(Boolean)
				.join(' '),
			confirmLabel: $t('admin.mailings.startConfirm')
		});
		if (!confirmed) return;
		busy = 'start';
		const response = await startMailing(id);
		busy = null;
		if (!response.success) {
			toast.error($t('admin.mailings.startFailed'), { description: translateError(response.error) });
			return;
		}
		toast.success($t('admin.mailings.started', { values: { count: response.data.recipients } }));
		await reloadDetail();
		startPollingIfNeeded();
		void loadList();
	}

	async function changeState(action: 'pause' | 'resume' | 'cancel') {
		if (!editingId) return;
		if (action === 'cancel') {
			const confirmed = await askConfirm({
				title: $t('admin.mailings.cancelTitle'),
				description: $t('admin.mailings.cancelDescription'),
				confirmLabel: $t('admin.mailings.cancelConfirm'),
				destructive: true
			});
			if (!confirmed) return;
		}
		busy = action;
		const response = await changeMailingState(editingId, action);
		busy = null;
		if (!response.success) toast.error(translateError(response.error));
		await reloadDetail();
		startPollingIfNeeded();
	}

	async function retryFailures() {
		if (!editingId) return;
		busy = 'retry';
		const response = await retryMailingFailures(editingId);
		busy = null;
		if (response.success) toast.success($t('admin.mailings.retried', { values: { count: response.data.retried } }));
		else toast.error(translateError(response.error));
		await reloadDetail();
		startPollingIfNeeded();
	}

	async function remove() {
		if (!editingId) {
			open = false;
			return;
		}
		const confirmed = await askConfirm({
			title: $t('admin.mailings.deleteTitle'),
			description: $t('admin.mailings.deleteDescription'),
			confirmLabel: $t('admin.mailings.deleteConfirm'),
			destructive: true
		});
		if (!confirmed) return;
		const response = await deleteMailing(editingId);
		if (!response.success) {
			toast.error(translateError(response.error));
			return;
		}
		open = false;
		void loadList();
	}
</script>

<PageHeader title={$t('admin.mailings.title')} description={$t('admin.mailings.description')}>
	{#snippet actions()}
		<Button variant="outline" onclick={() => openDraft(QUIZLAS_2_TEMPLATE)}>
			<FilePlus2 class="mr-2 size-4" aria-hidden="true" />
			{$t('admin.mailings.fromTemplate')}
		</Button>
		<Button onclick={() => openDraft(EMPTY_MAILING)}>
			<Mail class="mr-2 size-4" aria-hidden="true" />
			{$t('admin.mailings.new')}
		</Button>
	{/snippet}
</PageHeader>

{#if loading}
	<div class="space-y-3">
		{#each { length: 3 } as _, i (i)}
			<Skeleton class="h-24 w-full rounded-xl" />
		{/each}
	</div>
{:else if mailings.length === 0}
	<Empty.Root class="rounded-xl border border-dashed">
		<Empty.Header>
			<Empty.Media variant="icon"><Mail /></Empty.Media>
			<Empty.Title>{$t('admin.mailings.emptyTitle')}</Empty.Title>
			<Empty.Description>{$t('admin.mailings.emptyDescription')}</Empty.Description>
		</Empty.Header>
		<Empty.Content>
			<Button onclick={() => openDraft(QUIZLAS_2_TEMPLATE)}>{$t('admin.mailings.fromTemplate')}</Button>
		</Empty.Content>
	</Empty.Root>
{:else}
	<ul class="space-y-3">
		{#each mailings as mailing (mailing.id)}
			<li>
				<button
					type="button"
					class="w-full rounded-xl border bg-card p-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					onclick={() => openMailing(mailing)}
				>
					<div class="flex flex-wrap items-center gap-2">
						<span class="font-semibold">{mailing.name}</span>
						<Badge variant={statusVariant(mailing.status)}>{$t(`admin.mailings.status.${mailing.status}`)}</Badge>
						{#if mailing.grantBonusCredit}
							<Badge variant="outline" class="gap-1"><Gift class="size-3" aria-hidden="true" />{$t('admin.mailings.bonusBadge')}</Badge>
						{/if}
						<span class="ml-auto text-xs text-muted-foreground">
							{mailing.startedOnUtc ? formatDate(mailing.startedOnUtc) : formatDate(mailing.updatedOnUtc)}
						</span>
					</div>
					<p class="mt-1 truncate text-sm text-muted-foreground">{mailing.subject}</p>
					{#if mailing.status !== 'Draft'}
						<div class="mt-3 flex items-center gap-3">
							<Progress value={progressOf(mailing)} class="h-2 flex-1" aria-label={$t('admin.mailings.progress')} />
							<span class="shrink-0 text-xs tabular-nums text-muted-foreground">
								{$t('admin.mailings.countsShort', { values: { sent: mailing.counts.sent, total: mailing.counts.total, failed: mailing.counts.failed } })}
							</span>
						</div>
					{/if}
				</button>
			</li>
		{/each}
	</ul>
{/if}

<Sheet.Root {open} onOpenChange={(value) => { if (!value) void closeSheet(); }}>
	<Sheet.Content class="w-full gap-0 overflow-y-auto p-0 sm:max-w-6xl">
		<Sheet.Header class="border-b p-5">
			<Sheet.Title>{draft.name || $t('admin.mailings.untitled')}</Sheet.Title>
			<Sheet.Description>
				{#if detail && !isDraft}
					{$t(`admin.mailings.status.${detail.summary.status}`)}
					{#if detail.summary.startedOnUtc}· {$t('admin.mailings.startedBy', { values: { date: formatDate(detail.summary.startedOnUtc), email: detail.startedByEmail ?? '–' } })}{/if}
				{:else}
					{$t('admin.mailings.draftHint')}
				{/if}
			</Sheet.Description>
		</Sheet.Header>

		<div class="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
			<div class="space-y-5">
				{#if detail && !isDraft}
					{@const s = detail.summary}
					<Card.Root>
						<Card.Header class="pb-3">
							<Card.Title class="text-base">{$t('admin.mailings.progress')}</Card.Title>
						</Card.Header>
						<Card.Content class="space-y-4">
							<Progress value={progressOf(s)} class="h-3" aria-label={$t('admin.mailings.progress')} />
							<dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
								{#each [['sent', s.counts.sent], ['pending', s.counts.pending], ['failed', s.counts.failed], ['skipped', s.counts.skipped], ['total', s.counts.total], ['bonus', s.counts.bonusGranted]] as [key, value] (key)}
									<div class="rounded-lg border p-3">
										<dt class="text-xs text-muted-foreground">{$t(`admin.mailings.counts.${key}`)}</dt>
										<dd class="text-xl font-semibold tabular-nums">{value}</dd>
									</div>
								{/each}
							</dl>
							<p class="text-xs text-muted-foreground">
								{$t('admin.mailings.pace', { values: { perMinute: detail.perMinute, daily: detail.dailyLimit, sent: detail.sentLast24Hours } })}
							</p>
							<div class="flex flex-wrap gap-2">
								{#if s.status === 'Sending'}
									<Button variant="outline" onclick={() => changeState('pause')} disabled={busy !== null}>
										<Pause class="mr-2 size-4" aria-hidden="true" />{$t('admin.mailings.pause')}
									</Button>
								{:else if s.status === 'Paused'}
									<Button onclick={() => changeState('resume')} disabled={busy !== null}>
										<Play class="mr-2 size-4" aria-hidden="true" />{$t('admin.mailings.resume')}
									</Button>
								{/if}
								{#if s.status === 'Sending' || s.status === 'Paused'}
									<Button variant="outline" class="text-destructive" onclick={() => changeState('cancel')} disabled={busy !== null}>
										<Square class="mr-2 size-4" aria-hidden="true" />{$t('admin.mailings.cancel')}
									</Button>
								{/if}
							</div>
						</Card.Content>
					</Card.Root>

					{#if detail.failures.length > 0}
						<Card.Root>
							<Card.Header class="flex flex-row items-center justify-between gap-2 pb-3">
								<Card.Title class="text-base">{$t('admin.mailings.failuresTitle', { values: { count: s.counts.failed } })}</Card.Title>
								{#if s.status !== 'Cancelled'}
									<Button size="sm" variant="outline" onclick={retryFailures} disabled={busy !== null}>
										<RotateCcw class="mr-2 size-4" aria-hidden="true" />{$t('admin.mailings.retry')}
									</Button>
								{/if}
							</Card.Header>
							<Card.Content>
								<ul class="divide-y text-sm">
									{#each detail.failures as failure (failure.recipientId)}
										<li class="py-2">
											<span class="font-medium">{failure.email}</span>
											<span class="block text-xs text-muted-foreground">{failure.error ?? '–'}</span>
										</li>
									{/each}
								</ul>
							</Card.Content>
						</Card.Root>
					{/if}

					<Card.Root>
						<Card.Content class="space-y-1 pt-6 text-sm">
							<p><span class="text-muted-foreground">{$t('admin.mailings.subject')}:</span> {s.subject}</p>
							<p><span class="text-muted-foreground">{$t('admin.mailings.audienceLabel')}:</span> {$t(`admin.mailings.audience.${s.audience}`)}</p>
							<p><span class="text-muted-foreground">{$t('admin.mailings.bonus')}:</span> {s.grantBonusCredit ? $t('admin.mailings.yes') : $t('admin.mailings.no')}</p>
						</Card.Content>
					</Card.Root>
				{:else}
					<div class="space-y-2">
						<Label for="m-name">{$t('admin.mailings.name')}</Label>
						<Input id="m-name" bind:value={draft.name} maxlength={200} />
					</div>
					<div class="space-y-2">
						<Label for="m-subject">{$t('admin.mailings.subject')}</Label>
						<Input id="m-subject" bind:value={draft.subject} maxlength={200} oninput={schedulePreview} />
					</div>
					<div class="space-y-2">
						<Label for="m-preheader">{$t('admin.mailings.preheader')}</Label>
						<Input id="m-preheader" bind:value={draft.preheader} maxlength={300} oninput={schedulePreview} />
						<p class="text-xs text-muted-foreground">{$t('admin.mailings.preheaderHint')}</p>
					</div>
					<div class="space-y-2">
						<Label for="m-body">{$t('admin.mailings.body')}</Label>
						<Textarea id="m-body" bind:value={draft.body} rows={18} maxlength={20000} class="font-mono text-sm" oninput={schedulePreview} />
						<details class="rounded-lg border p-3 text-xs text-muted-foreground">
							<summary class="cursor-pointer font-medium text-foreground">{$t('admin.mailings.markupHelpTitle')}</summary>
							<ul class="mt-2 space-y-1 font-mono">
								<li># Rubrik · ## Underrubrik · **fet** · - punkt · ---</li>
								<li>[länktext](https://… eller /sida) · [[Knapptext]]({'{'}spelaUrl{'}'})</li>
								<li>{'{'}förnamn{'}'} · {'{'}villkorsdatum{'}'} · {'{'}spelaUrl{'}'} · {'{'}skapaUrl{'}'}</li>
							</ul>
							<p class="mt-2">{$t('admin.mailings.markupHelpNote')}</p>
						</details>
					</div>
					<div class="grid gap-4 sm:grid-cols-2">
						<div class="space-y-2">
							<Label for="m-audience">{$t('admin.mailings.audienceLabel')}</Label>
							<Select.Root type="single" bind:value={draft.audience} onValueChange={refreshAudience}>
								<Select.Trigger id="m-audience" class="w-full">{$t(`admin.mailings.audience.${draft.audience}`)}</Select.Trigger>
								<Select.Content>
									{#each AUDIENCES as audience (audience)}
										<Select.Item value={audience} label={$t(`admin.mailings.audience.${audience}`)}>{$t(`admin.mailings.audience.${audience}`)}</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
							<p class="flex items-center gap-1 text-xs text-muted-foreground">
								<Users class="size-3" aria-hidden="true" />
								{#if audienceCount}
									{$t('admin.mailings.audienceCount', { values: { count: audienceCount.count } })}
								{:else}
									…
								{/if}
							</p>
						</div>
						<div class="flex items-start justify-between gap-3 rounded-lg border p-3">
							<Label for="m-bonus" class="flex-col items-start gap-1 font-normal">
								<span class="font-medium">{$t('admin.mailings.bonusSwitch')}</span>
								<span class="text-xs text-muted-foreground">{$t('admin.mailings.bonusHint')}</span>
							</Label>
							<Switch id="m-bonus" bind:checked={draft.grantBonusCredit} />
						</div>
					</div>
					<div class="flex flex-wrap gap-2 border-t pt-4">
						<Button variant="outline" onclick={save} disabled={!valid || busy !== null}>
							{#if busy === 'save'}<Loader2 class="mr-2 size-4 animate-spin" aria-hidden="true" />{/if}
							{$t('admin.mailings.save')}
						</Button>
						<Button variant="outline" onclick={sendTest} disabled={!valid || busy !== null}>
							{#if busy === 'test'}<Loader2 class="mr-2 size-4 animate-spin" aria-hidden="true" />{:else}<Send class="mr-2 size-4" aria-hidden="true" />{/if}
							{$t('admin.mailings.sendTest')}
						</Button>
						<Button onclick={start} disabled={!valid || busy !== null}>
							{#if busy === 'start'}<Loader2 class="mr-2 size-4 animate-spin" aria-hidden="true" />{:else}<Play class="mr-2 size-4" aria-hidden="true" />{/if}
							{$t('admin.mailings.start')}
						</Button>
						<Button variant="ghost" class="ml-auto text-destructive" onclick={remove} disabled={busy !== null}>
							<Trash2 class="mr-2 size-4" aria-hidden="true" />{$t('admin.mailings.delete')}
						</Button>
					</div>
				{/if}
			</div>

			<div class="space-y-2">
				<p class="text-sm font-medium">{$t('admin.mailings.preview')}</p>
				<p class="truncate text-xs text-muted-foreground">{$t('admin.mailings.previewSubject')}: {previewSubject}</p>
				<iframe
					title={$t('admin.mailings.preview')}
					sandbox=""
					srcdoc={previewHtml}
					class="h-[720px] w-full rounded-lg border bg-white"
				></iframe>
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>
