<script lang="ts">
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { translateError } from '$lib/utils/translate-error';
	import {
		getAdminQuizReports,
		closeQuizReport,
		QUIZ_REPORT_REASONS,
		type AdminQuizReport,
		type AdminQuizReportsResponse,
		type QuizReportReason,
		type QuizReportStatus
	} from '$lib/api/reports';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Card from '$lib/components/ui/card';
	import { toast } from 'svelte-sonner';
	import { Flag, Check, X, ExternalLink, ChevronLeft, ChevronRight } from '@lucide/svelte';

	const STATUSES: QuizReportStatus[] = ['Open', 'Resolved', 'Dismissed'];

	let status = $state<QuizReportStatus | ''>('Open');
	let reason = $state<QuizReportReason | ''>('');
	let page = $state(1);
	let data = $state<AdminQuizReportsResponse | null>(null);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	const fmt = (value: string) => formatDateTime(value, $locale ?? 'sv');

	async function load() {
		isLoading = true;
		loadError = null;
		const result = await getAdminQuizReports({ status, reason, page, pageSize: 20 });
		if (result.success) {
			data = result.data;
		} else {
			loadError = translateError(result.error);
		}
		isLoading = false;
	}

	function onFilterChange() {
		page = 1;
		void load();
	}

	function goToPage(next: number) {
		page = next;
		void load();
	}

	async function close(report: AdminQuizReport, action: 'resolve' | 'dismiss') {
		busyId = report.id;
		const result = await closeQuizReport(report.id, action);
		busyId = null;
		if (result.success) {
			toast.success(action === 'resolve' ? $t('admin.reports.resolvedToast') : $t('admin.reports.dismissedToast'));
			await load();
		} else {
			toast.error(translateError(result.error));
		}
	}

	function statusVariant(value: QuizReportStatus): 'default' | 'secondary' | 'outline' {
		if (value === 'Open') return 'default';
		if (value === 'Resolved') return 'secondary';
		return 'outline';
	}

	onMount(load);
</script>

<svelte:head>
	<title>{$t('admin.reports.pageTitle')}</title>
</svelte:head>

<div class="container max-w-5xl space-y-6 py-8">
	<div class="flex items-start gap-3">
		<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
			<Flag class="h-5 w-5 text-primary" aria-hidden="true" />
		</div>
		<div>
			<h1 class="text-2xl font-bold">{$t('admin.reports.title')}</h1>
			<p class="text-sm text-muted-foreground">{$t('admin.reports.description')}</p>
		</div>
	</div>

	<div class="flex flex-wrap items-end gap-4">
		<label class="flex flex-col gap-1 text-sm">
			<span class="font-medium">{$t('admin.reports.filters.status')}</span>
			<select
				class="h-9 rounded-md border bg-background px-3 text-sm"
				bind:value={status}
				onchange={onFilterChange}
			>
				<option value="">{$t('admin.reports.filters.all')}</option>
				{#each STATUSES as option (option)}
					<option value={option}>{$t(`admin.reports.status.${option}`)}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-sm">
			<span class="font-medium">{$t('admin.reports.filters.reason')}</span>
			<select
				class="h-9 rounded-md border bg-background px-3 text-sm"
				bind:value={reason}
				onchange={onFilterChange}
			>
				<option value="">{$t('admin.reports.filters.all')}</option>
				{#each QUIZ_REPORT_REASONS as option (option)}
					<option value={option}>{$t(`reports.reasons.${option}.label`)}</option>
				{/each}
			</select>
		</label>
		{#if data}
			<p class="pb-2 text-sm text-muted-foreground" aria-live="polite">
				{$t('admin.reports.total', { values: { count: data.totalCount } })}
			</p>
		{/if}
	</div>

	{#if isLoading && !data}
		<div class="space-y-3">
			{#each [1, 2, 3] as i (i)}
				<Skeleton class="h-32 w-full" />
			{/each}
		</div>
	{:else if loadError}
		<Card.Root>
			<Card.Content class="flex flex-col items-center gap-3 py-8 text-center">
				<p class="text-sm text-muted-foreground">{loadError}</p>
				<Button variant="outline" onclick={load}>{$t('admin.reports.retry')}</Button>
			</Card.Content>
		</Card.Root>
	{:else if data && data.items.length === 0}
		<Card.Root>
			<Card.Content class="py-10 text-center text-sm text-muted-foreground">{$t('admin.reports.empty')}</Card.Content>
		</Card.Root>
	{:else if data}
		<ul class="space-y-3">
			{#each data.items as report (report.id)}
				<li>
					<Card.Root>
						<Card.Content class="space-y-3 pt-6">
							<div class="flex flex-wrap items-center gap-2">
								<Badge variant={statusVariant(report.status)}>{$t(`admin.reports.status.${report.status}`)}</Badge>
								<Badge variant="outline">{$t(`reports.reasons.${report.reason}.label`)}</Badge>
								<span class="text-xs text-muted-foreground">{fmt(report.createdAt)}</span>
								<span class="text-xs text-muted-foreground">
									· {report.reportedByLoggedInUser ? $t('admin.reports.loggedIn') : $t('admin.reports.anonymous')}
								</span>
							</div>

							<div>
								<a
									href="/quizzes/{report.quizId}"
									class="inline-flex items-center gap-1 font-semibold hover:text-primary hover:underline"
								>
									{report.quizTitle}
									<ExternalLink class="h-3.5 w-3.5" aria-hidden="true" />
								</a>
								<span class="ml-2 text-xs text-muted-foreground">{report.quizPublicationStatus}</span>
							</div>

							{#if report.questionId}
								<div class="rounded-md bg-muted/50 p-3 text-sm">
									<p class="font-medium">{report.questionText ?? $t('admin.reports.questionDeleted')}</p>
									{#if report.questionAnswer}
										<p class="mt-1 text-muted-foreground">
											{$t('admin.reports.answer')} <span class="font-medium text-foreground">{report.questionAnswer}</span>
										</p>
									{/if}
									{#if report.songTitle}
										<p class="mt-1 text-xs text-muted-foreground">{report.songArtist} – {report.songTitle}</p>
									{/if}
								</div>
							{:else}
								<p class="text-sm text-muted-foreground">{$t('admin.reports.wholeQuiz')}</p>
							{/if}

							{#if report.comment}
								<p class="border-l-2 border-primary/40 pl-3 text-sm">”{report.comment}”</p>
							{/if}

							{#if report.status === 'Open'}
								<div class="flex flex-wrap gap-2">
									<Button size="sm" class="gap-1.5" disabled={busyId === report.id} onclick={() => close(report, 'resolve')}>
										<Check class="h-4 w-4" aria-hidden="true" />
										{$t('admin.reports.resolve')}
									</Button>
									<Button
										size="sm"
										variant="outline"
										class="gap-1.5"
										disabled={busyId === report.id}
										onclick={() => close(report, 'dismiss')}
									>
										<X class="h-4 w-4" aria-hidden="true" />
										{$t('admin.reports.dismiss')}
									</Button>
								</div>
							{:else if report.resolvedAt}
								<p class="text-xs text-muted-foreground">{$t('admin.reports.handledAt', { values: { date: fmt(report.resolvedAt) } })}</p>
							{/if}
						</Card.Content>
					</Card.Root>
				</li>
			{/each}
		</ul>

		{#if data.totalPages > 1}
			<nav class="flex items-center justify-center gap-3" aria-label={$t('admin.reports.pagination')}>
				<Button variant="outline" size="sm" disabled={!data.hasPreviousPage} onclick={() => goToPage(page - 1)}>
					<ChevronLeft class="h-4 w-4" aria-hidden="true" />
					<span class="sr-only">{$t('admin.reports.previous')}</span>
				</Button>
				<span class="text-sm">{data.page} / {data.totalPages}</span>
				<Button variant="outline" size="sm" disabled={!data.hasNextPage} onclick={() => goToPage(page + 1)}>
					<ChevronRight class="h-4 w-4" aria-hidden="true" />
					<span class="sr-only">{$t('admin.reports.next')}</span>
				</Button>
			</nav>
		{/if}
	{/if}
</div>
