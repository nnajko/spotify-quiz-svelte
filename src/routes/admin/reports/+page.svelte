<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { formatRelativeTime } from '$lib/utils/relative-time';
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
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import { DataTable, DataTableFacet, DataTableSearch, type AdminColumn } from '$lib/components/admin/data-table';
	import { renderSnippet } from '$lib/components/ui/data-table';
	import * as Tabs from '$lib/components/ui/tabs';
	import * as Sheet from '$lib/components/ui/sheet';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import { Check, ExternalLink, PanelRight, X } from '@lucide/svelte';

	const STATUSES: QuizReportStatus[] = ['Open', 'Resolved', 'Dismissed'];

	const query = createUrlQuery({ page: '1', pageSize: '20', status: 'Open', reason: '', search: '', report: '' });

	const params = $derived({
		page: query.getNumber('page'),
		pageSize: Math.min(100, query.getNumber('pageSize')),
		// "all" in the URL means no status filter
		status: (STATUSES.includes(query.get('status') as QuizReportStatus) ? query.get('status') : '') as QuizReportStatus | '',
		reason: (QUIZ_REPORT_REASONS.includes(query.get('reason') as QuizReportReason) ? query.get('reason') : '') as
			| QuizReportReason
			| '',
		search: query.get('search')
	});

	let data = $state<AdminQuizReportsResponse | null>(null);
	let loading = $state(true);
	let busyId = $state<string | null>(null);
	let requestId = 0;

	async function load() {
		const id = ++requestId;
		loading = true;
		const result = await getAdminQuizReports(params);
		if (id !== requestId) return;
		if (result.success) data = result.data;
		else toast.error(translateError(result.error));
		loading = false;
	}

	const listKey = $derived(JSON.stringify(params));
	$effect(() => {
		void listKey;
		void load();
	});

	const lang = $derived($locale ?? 'sv');
	const openReport = $derived(data?.items.find((r) => r.id === query.get('report')) ?? null);

	async function close(report: AdminQuizReport, action: 'resolve' | 'dismiss') {
		busyId = report.id;
		const result = await closeQuizReport(report.id, action);
		busyId = null;
		if (result.success) {
			toast.success(action === 'resolve' ? $t('admin.reports.resolvedToast') : $t('admin.reports.dismissedToast'));
			if (query.get('report') === report.id) query.set({ report: '', page: params.page }, { replace: true });
			void adminBadges.refresh();
			await load();
		} else {
			toast.error(translateError(result.error));
		}
	}

	const statusTone = { Open: 'warning', Resolved: 'success', Dismissed: 'neutral' } as const;

	const columns: AdminColumn<AdminQuizReport>[] = $derived([
		{
			id: 'report',
			meta: { label: $t('admin.reports.table.report') },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(reportCell, row.original)
		},
		{
			id: 'reason',
			meta: { label: $t('admin.reports.filters.reason') },
			cell: ({ row }) => renderSnippet(reasonCell, row.original)
		},
		{
			id: 'comment',
			meta: { label: $t('admin.reports.table.comment') },
			cell: ({ row }) => renderSnippet(commentCell, row.original)
		},
		{
			id: 'created',
			meta: { label: $t('admin.reports.table.reported') },
			cell: ({ row }) => renderSnippet(dateCell, row.original)
		},
		{
			id: 'actions',
			meta: { label: '', class: 'text-right' },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(actionsCell, row.original)
		}
	]);
</script>

<PageHeader title={$t('admin.reports.title')} description={$t('admin.reports.description')} />

<Tabs.Root
	value={params.status || 'all'}
	onValueChange={(value) => query.set({ status: value })}
	class="mb-4"
>
	<Tabs.List>
		{#each STATUSES as status (status)}
			<Tabs.Trigger value={status} class="gap-1.5">
				{$t(`admin.reports.statusTab.${status}`)}
				{#if status === 'Open' && adminBadges.counts.openReports > 0}
					<span class="rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary tabular-nums">{adminBadges.counts.openReports}</span>
				{/if}
			</Tabs.Trigger>
		{/each}
		<Tabs.Trigger value="all">{$t('admin.reports.filters.all')}</Tabs.Trigger>
	</Tabs.List>
</Tabs.Root>

<DataTable
	{columns}
	data={data?.items ?? []}
	getRowId={(r) => r.id}
	total={data?.totalCount ?? 0}
	page={params.page}
	pageSize={params.pageSize}
	{loading}
	onPageChange={(p) => query.set({ page: p })}
	onPageSizeChange={(size) => query.set({ pageSize: size })}
	onRowClick={(r) => query.set({ report: r.id, page: params.page })}
	activeRowId={query.get('report') || null}
	emptyTitle={params.status === 'Open' ? $t('admin.reports.emptyOpen') : $t('admin.reports.empty')}
	emptyDescription={params.status === 'Open' ? $t('admin.reports.emptyOpenDescription') : undefined}
	storageKey="reports"
>
	{#snippet toolbar()}
		<DataTableSearch
			value={params.search}
			placeholder={$t('admin.reports.searchPlaceholder')}
			onSearch={(search) => query.set({ search }, { replace: true })}
		/>
		<DataTableFacet
			title={$t('admin.reports.filters.reason')}
			value={params.reason}
			options={QUIZ_REPORT_REASONS.map((r) => ({ value: r, label: $t(`reports.reasons.${r}.label`) }))}
			onChange={(reason) => query.set({ reason })}
		/>
	{/snippet}

	{#snippet mobileRow(report: AdminQuizReport)}
		<div class="space-y-1.5">
			<div class="flex items-center gap-2">
				<StatusDot tone={statusTone[report.status]}>{$t(`admin.reports.status.${report.status}`)}</StatusDot>
				<span class="text-xs text-muted-foreground">{$t(`reports.reasons.${report.reason}.label`)}</span>
				<span class="ml-auto text-xs text-muted-foreground">{formatRelativeTime(report.createdAt, lang)}</span>
			</div>
			<p class="truncate text-sm font-medium">{report.quizTitle}</p>
			{#if report.comment}<p class="line-clamp-2 text-sm text-muted-foreground">”{report.comment}”</p>{/if}
		</div>
	{/snippet}
</DataTable>

<Sheet.Root open={!!openReport} onOpenChange={(open) => !open && query.set({ report: '', page: params.page }, { replace: true })}>
	<Sheet.Content class="w-full sm:max-w-lg">
		{#if openReport}
			<Sheet.Header>
				<div class="flex flex-wrap items-center gap-2 pr-6">
					<StatusDot tone={statusTone[openReport.status]}>{$t(`admin.reports.status.${openReport.status}`)}</StatusDot>
					<StatusDot>{$t(`reports.reasons.${openReport.reason}.label`)}</StatusDot>
				</div>
				<Sheet.Title class="text-lg">{openReport.quizTitle}</Sheet.Title>
				<Sheet.Description>
					{formatDateTime(openReport.createdAt, lang)} ·
					{openReport.reportedByLoggedInUser ? $t('admin.reports.loggedIn') : $t('admin.reports.anonymous')}
				</Sheet.Description>
			</Sheet.Header>
			<div class="flex-1 space-y-4 overflow-y-auto px-4">
				{#if openReport.questionId}
					<div class="rounded-lg border bg-muted/40 p-4 text-sm">
						{#if openReport.songTitle}
							<p class="mb-1 text-xs text-muted-foreground">{openReport.songArtist} – {openReport.songTitle}</p>
						{/if}
						<p class="font-medium">{openReport.questionText ?? $t('admin.reports.questionDeleted')}</p>
						{#if openReport.questionAnswer}
							<p class="mt-2 text-muted-foreground">
								{$t('admin.reports.answer')} <span class="font-medium text-foreground">{openReport.questionAnswer}</span>
							</p>
						{/if}
					</div>
				{:else}
					<p class="text-sm text-muted-foreground">{$t('admin.reports.wholeQuiz')}</p>
				{/if}
				{#if openReport.comment}
					<blockquote class="border-l-2 border-primary/50 pl-3 text-sm">”{openReport.comment}”</blockquote>
				{/if}
				<div class="flex flex-wrap gap-2">
					<Button size="sm" variant="outline" href={`/admin/quizzes?quiz=${openReport.quizId}`}>
						<PanelRight class="size-4" aria-hidden="true" />{$t('admin.reports.openQuiz')}
					</Button>
					<Button size="sm" variant="ghost" href={`/quizzes/${openReport.quizId}`}>
						<ExternalLink class="size-4" aria-hidden="true" />{$t('admin.reports.openEditor')}
					</Button>
				</div>
				{#if openReport.resolvedAt}
					<p class="text-xs text-muted-foreground">
						{$t('admin.reports.handledAt', { values: { date: formatDateTime(openReport.resolvedAt, lang) } })}
					</p>
				{/if}
			</div>
			{#if openReport.status === 'Open'}
				{@const report = openReport}
				<Sheet.Footer class="flex-row justify-end gap-2 border-t">
					<Button variant="outline" disabled={busyId === report.id} onclick={() => close(report, 'dismiss')}>
						<X class="size-4" aria-hidden="true" />{$t('admin.reports.dismiss')}
					</Button>
					<Button disabled={busyId === report.id} onclick={() => close(report, 'resolve')}>
						<Check class="size-4" aria-hidden="true" />{$t('admin.reports.resolve')}
					</Button>
				</Sheet.Footer>
			{/if}
		{/if}
	</Sheet.Content>
</Sheet.Root>

{#snippet reportCell(report: AdminQuizReport)}
	<div class="min-w-0 max-w-sm">
		<p class="truncate font-medium">{report.quizTitle}</p>
		<p class="truncate text-xs text-muted-foreground">
			{report.questionId ? (report.questionText ?? $t('admin.reports.questionDeleted')) : $t('admin.reports.wholeQuiz')}
		</p>
	</div>
{/snippet}

{#snippet reasonCell(report: AdminQuizReport)}
	<div class="flex flex-col items-start gap-1">
		<span class="whitespace-nowrap">{$t(`reports.reasons.${report.reason}.label`)}</span>
		{#if !params.status}
			<StatusDot tone={statusTone[report.status]}>{$t(`admin.reports.status.${report.status}`)}</StatusDot>
		{/if}
	</div>
{/snippet}

{#snippet commentCell(report: AdminQuizReport)}
	<p class="line-clamp-2 max-w-xs text-muted-foreground">{report.comment ?? '–'}</p>
{/snippet}

{#snippet dateCell(report: AdminQuizReport)}
	<span class="whitespace-nowrap text-muted-foreground">{formatRelativeTime(report.createdAt, lang)}</span>
{/snippet}

{#snippet actionsCell(report: AdminQuizReport)}
	{#if report.status === 'Open'}
		<div class="flex justify-end gap-1">
			<Button size="sm" variant="ghost" class="h-8" disabled={busyId === report.id} onclick={() => close(report, 'dismiss')}>
				{$t('admin.reports.dismiss')}
			</Button>
			<Button size="sm" variant="outline" class="h-8" disabled={busyId === report.id} onclick={() => close(report, 'resolve')}>
				<Check class="size-4" aria-hidden="true" />{$t('admin.reports.resolve')}
			</Button>
		</div>
	{/if}
{/snippet}
