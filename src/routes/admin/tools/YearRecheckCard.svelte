<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { t } from '$lib/i18n';
	import { startSongYearRecheck, getSongYearRecheckStatus } from '$lib/api/admin';
	import type { SongYearRecheckStatus } from '$lib/types/api';
	import { translateError } from '$lib/utils/translate-error';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Progress } from '$lib/components/ui/progress';
	import { toast } from 'svelte-sonner';
	import { CalendarCheck, Loader2, Play } from '@lucide/svelte';

	let status = $state<SongYearRecheckStatus | null>(null);
	let pollTimer: ReturnType<typeof setTimeout> | undefined;

	const job = $derived(status?.job);
	const running = $derived(job?.state === 'Running');
	const percent = $derived(job && job.total > 0 ? Math.round((job.processed / job.total) * 100) : 0);

	function schedulePoll() {
		clearTimeout(pollTimer);
		pollTimer = setTimeout(poll, 3000);
	}

	async function poll() {
		const result = await getSongYearRecheckStatus();
		if (!result.success) {
			schedulePoll();
			return;
		}
		const previous = status?.job.state;
		status = result.data;
		const state = result.data.job.state;
		if (state === 'Running') {
			schedulePoll();
		} else if (previous === 'Running' && state === 'Completed') {
			toast.success(
				$t('admin.tools.years.done', { values: { reliable: result.data.job.updated, other: result.data.job.noMatch } })
			);
		} else if (previous === 'Running' && state === 'Failed') {
			toast.error($t('admin.tools.years.error'), { description: result.data.job.errorMessage ?? undefined });
		}
	}

	async function start() {
		const result = await startSongYearRecheck();
		if (!result.success) {
			toast.error($t('admin.tools.years.error'), { description: translateError(result.error) });
			return;
		}
		toast.info($t('admin.tools.years.started'));
		await poll();
	}

	onMount(poll);
	onDestroy(() => clearTimeout(pollTimer));
</script>

<Card.Root>
	<Card.Header>
		<div class="flex items-start gap-3">
			<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<CalendarCheck class="size-4" aria-hidden="true" />
			</span>
			<div class="space-y-1">
				<Card.Title>{$t('admin.tools.years.title')}</Card.Title>
				<Card.Description>{$t('admin.tools.years.description')}</Card.Description>
			</div>
		</div>
	</Card.Header>
	<Card.Content class="space-y-4">
		{#if running && job}
			<div class="space-y-2" aria-live="polite">
				<div class="flex justify-between text-sm">
					<span>{$t('admin.tools.years.progress', { values: { processed: job.processed, total: job.total } })}</span>
					<span class="tabular-nums text-muted-foreground">{percent} %</span>
				</div>
				<Progress value={percent} aria-label={$t('admin.tools.years.title')} />
			</div>
		{:else if status}
			<p class="text-sm text-muted-foreground">
				{#if status.pendingSongs === 0}
					{$t('admin.tools.years.nothingPending')} ·
				{/if}
				{$t('admin.tools.years.summary', {
					values: { reliable: status.reliableSongs, total: status.totalSongs, pending: status.pendingSongs }
				})}
			</p>
			{#if job?.state === 'Failed' && job.errorMessage}
				<p class="text-sm text-destructive">{job.errorMessage}</p>
			{/if}
		{/if}
	</Card.Content>
	<Card.Footer>
		<Button onclick={start} disabled={running || status?.pendingSongs === 0}>
			{#if running}
				<Loader2 class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
			{:else}
				<Play class="size-4" aria-hidden="true" />
			{/if}
			{$t('admin.tools.years.button')}
		</Button>
	</Card.Footer>
</Card.Root>
