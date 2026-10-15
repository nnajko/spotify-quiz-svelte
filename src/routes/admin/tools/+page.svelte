<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { startBackfillSongPreviews, getBackfillSongPreviewsStatus } from '$lib/api/admin';
	import type { BackfillStatus } from '$lib/types/api';
	import { translateError } from '$lib/utils/translate-error';
	import { formatDateTime } from '$lib/utils/date-format';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import YearRecheckCard from './YearRecheckCard.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Progress } from '$lib/components/ui/progress';
	import { toast } from 'svelte-sonner';
	import { AudioLines, Loader2, Play } from '@lucide/svelte';

	// The server's status endpoint is the single source of truth for the job.
	let status = $state<BackfillStatus | null>(null);
	let pollTimer: ReturnType<typeof setTimeout> | undefined;

	const running = $derived(status?.state === 'Running');
	const percent = $derived(status && status.total > 0 ? Math.round((status.processed / status.total) * 100) : 0);
	const lang = $derived($locale ?? 'sv');

	function schedulePoll() {
		clearTimeout(pollTimer);
		pollTimer = setTimeout(poll, 3000);
	}

	async function poll() {
		const result = await getBackfillSongPreviewsStatus();
		if (!result.success) {
			// Transient failures: just try again
			schedulePoll();
			return;
		}
		const previous = status?.state;
		status = result.data;
		if (result.data.state === 'Running') {
			schedulePoll();
		} else if (previous === 'Running' && result.data.state === 'Completed') {
			toast.success(
				$t('admin.songs.backfillDone', { values: { updated: result.data.updated, noMatch: result.data.noMatch } })
			);
		} else if (previous === 'Running' && result.data.state === 'Failed') {
			toast.error($t('admin.songs.backfillError'), { description: result.data.errorMessage ?? undefined });
		}
	}

	async function start() {
		const result = await startBackfillSongPreviews();
		if (!result.success) {
			toast.error($t('admin.songs.backfillError'), { description: translateError(result.error) });
			return;
		}
		status = result.data;
		toast.info($t('admin.songs.backfillStarted'));
		schedulePoll();
	}

	onMount(poll);
	onDestroy(() => clearTimeout(pollTimer));
</script>

<PageHeader title={$t('admin.tools.title')} description={$t('admin.tools.description')} />

<div class="grid gap-4 lg:grid-cols-2">
	<Card.Root>
		<Card.Header>
			<div class="flex items-start gap-3">
				<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<AudioLines class="size-4" aria-hidden="true" />
				</span>
				<div class="space-y-1">
					<Card.Title>{$t('admin.tools.previews.title')}</Card.Title>
					<Card.Description>{$t('admin.tools.previews.description')}</Card.Description>
				</div>
			</div>
		</Card.Header>
		<Card.Content class="space-y-4">
			{#if running && status}
				<div class="space-y-2" aria-live="polite">
					<div class="flex justify-between text-sm">
						<span>{$t('admin.songs.backfillProgress', { values: { processed: status.processed, total: status.total } })}</span>
						<span class="tabular-nums text-muted-foreground">{percent} %</span>
					</div>
					<Progress value={percent} aria-label={$t('admin.tools.previews.title')} />
				</div>
			{:else if status && status.state !== 'Idle'}
				<div class="space-y-1 text-sm">
					<div class="flex items-center gap-2">
						<span class="text-muted-foreground">{$t('admin.tools.previews.lastRun')}</span>
						{#if status.state === 'Failed'}
							<StatusDot tone="danger">{$t('admin.tools.previews.failed')}</StatusDot>
						{:else}
							<StatusDot tone="success">{$t('admin.tools.previews.completed')}</StatusDot>
						{/if}
					</div>
					{#if status.completedAt}
						<p class="text-muted-foreground">{formatDateTime(status.completedAt, lang)}</p>
					{/if}
					{#if status.state === 'Completed'}
						<p>{$t('admin.songs.backfillDone', { values: { updated: status.updated, noMatch: status.noMatch } })}</p>
					{:else if status.errorMessage}
						<p class="text-destructive">{status.errorMessage}</p>
					{/if}
				</div>
			{/if}
		</Card.Content>
		<Card.Footer>
			<Button onclick={start} disabled={running}>
				{#if running}
					<Loader2 class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
				{:else}
					<Play class="size-4" aria-hidden="true" />
				{/if}
				{$t('admin.songs.backfillButton')}
			</Button>
		</Card.Footer>
	</Card.Root>

	<YearRecheckCard />
</div>
