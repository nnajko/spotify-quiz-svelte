<script lang="ts">
	import { goto } from '$app/navigation';
	import { t, locale } from '$lib/i18n';
	import { getAllQuizzes, approveQuiz } from '$lib/api/admin';
	import { getLatestModerationReviews } from '$lib/api/moderation';
	import type { AdminQuizSummary, AllQuizzesResponse, PublicationStatus } from '$lib/types/api';
	import type { AdminQuizSort } from '$lib/types/admin';
	import type { QuizModerationReview } from '$lib/types/moderation';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import { translateError } from '$lib/utils/translate-error';
	import { formatDate } from '$lib/utils/date-format';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import QuizStatusBadge from '$lib/components/admin/QuizStatusBadge.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import QuizSheet from '$lib/components/admin/QuizSheet.svelte';
	import AiQuizGeneratorSheet from '$lib/components/admin/AiQuizGeneratorSheet.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import { DataTable, DataTableSearch, type AdminColumn } from '$lib/components/admin/data-table';
	import { renderSnippet } from '$lib/components/ui/data-table';
	import * as Tabs from '$lib/components/ui/tabs';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import { Check, Ellipsis, ExternalLink, Flag, Music, PanelRight, Pencil, Sparkles, Star } from '@lucide/svelte';

	const STATUSES: PublicationStatus[] = ['PendingApproval', 'Approved', 'Draft', 'Rejected'];
	const SORTS: AdminQuizSort[] = ['createdOnUtc', 'title', 'plays', 'rating'];

	const query = createUrlQuery({
		page: '1',
		pageSize: '20',
		search: '',
		status: '',
		sort: 'createdOnUtc',
		dir: 'desc',
		quiz: ''
	});

	const params = $derived({
		page: query.getNumber('page'),
		pageSize: Math.min(100, query.getNumber('pageSize')),
		search: query.get('search'),
		status: (STATUSES.includes(query.get('status') as PublicationStatus) ? query.get('status') : '') as PublicationStatus | '',
		sort: (SORTS.includes(query.get('sort') as AdminQuizSort) ? query.get('sort') : 'createdOnUtc') as AdminQuizSort,
		dir: (query.get('dir') === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc'
	});
	const openQuizId = $derived(query.get('quiz') || null);
	const isReviewQueue = $derived(params.status === 'PendingApproval');

	let result = $state<AllQuizzesResponse | null>(null);
	let loading = $state(true);
	let reviews = $state<Record<string, QuizModerationReview>>({});
	let requestId = 0;
	let generatorOpen = $state(false);

	async function load() {
		const id = ++requestId;
		loading = true;
		const response = await getAllQuizzes({ ...params, status: params.status || undefined });
		if (id !== requestId) return;
		if (response.success) {
			result = response.data;
			void loadReviews(response.data.items);
		} else {
			toast.error($t('admin.quizzes.toast.loadError'), { description: translateError(response.error) });
		}
		loading = false;
	}

	async function loadReviews(items: AdminQuizSummary[]) {
		const pending = items.filter((q) => q.publicationStatus === 'PendingApproval').map((q) => q.id);
		if (pending.length === 0) {
			reviews = {};
			return;
		}
		const response = await getLatestModerationReviews(pending);
		if (response.success) reviews = Object.fromEntries(response.data.map((r) => [r.quizId, r]));
	}

	const listKey = $derived(JSON.stringify(params));
	$effect(() => {
		void listKey;
		void load();
	});

	const lang = $derived($locale ?? 'sv');
	const openSummary = $derived(result?.items.find((q) => q.id === openQuizId) ?? null);

	function openQuiz(quiz: AdminQuizSummary) {
		query.set({ quiz: quiz.id, page: params.page });
	}

	async function approveMany(quizzes: AdminQuizSummary[]) {
		let ok = 0;
		for (const quiz of quizzes) {
			const response = await approveQuiz(quiz.id);
			if (response.success) ok++;
		}
		if (ok > 0) toast.success($t('admin.quizzes.toast.approvedMany', { values: { count: ok } }));
		if (ok < quizzes.length) toast.error($t('admin.quizzes.toast.approveError'));
		void adminBadges.refresh();
		void load();
	}

	function verdictTone(review: QuizModerationReview | undefined) {
		if (!review) return 'neutral' as const;
		if (review.wordListHits.length > 0) return 'danger' as const;
		if (review.finalDecision === 'Approve') return 'success' as const;
		if (review.finalDecision === 'RequestChanges') return 'danger' as const;
		return 'warning' as const;
	}

	const columns: AdminColumn<AdminQuizSummary>[] = $derived([
		{
			id: 'quiz',
			meta: { label: $t('admin.quizzes.table.title'), sortKey: 'title' },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(quizCell, row.original)
		},
		{
			id: 'status',
			meta: { label: $t('admin.quizzes.table.status') },
			cell: ({ row }) => renderSnippet(statusCell, row.original)
		},
		{
			id: 'songs',
			meta: { label: $t('admin.quizzes.table.songs'), class: 'text-right' },
			cell: ({ row }) => row.original.songCount ?? row.original.questionCount
		},
		{
			id: 'plays',
			meta: { label: $t('admin.quizzes.table.plays'), sortKey: 'plays', class: 'text-right' },
			cell: ({ row }) => row.original.plays ?? 0
		},
		{
			id: 'rating',
			meta: { label: $t('admin.quizzes.table.rating'), sortKey: 'rating' },
			cell: ({ row }) => renderSnippet(ratingCell, row.original)
		},
		{
			id: 'reports',
			meta: { label: $t('admin.quizzes.table.reports'), class: 'text-right' },
			cell: ({ row }) => renderSnippet(reportsCell, row.original)
		},
		{
			id: 'style',
			meta: { label: $t('admin.quizzes.table.style'), hidden: true },
			cell: ({ row }) =>
				row.original.quizStyle ? $t(`quizStyle.${row.original.quizStyle.toLowerCase()}.name`) : '–'
		},
		{
			id: 'created',
			meta: { label: $t('admin.quizzes.table.created'), sortKey: 'createdOnUtc' },
			cell: ({ row }) => renderSnippet(dateCell, row.original.createdAt)
		},
		{
			id: 'actions',
			meta: { label: '', class: 'w-10 text-right' },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(actionsCell, row.original)
		}
	]);
</script>

<PageHeader
	title={isReviewQueue ? $t('admin.quizzes.reviewTitle') : $t('admin.quizzes.title')}
	description={isReviewQueue ? $t('admin.quizzes.reviewDescription') : $t('admin.quizzes.description')}
>
	{#snippet actions()}
		<Button onclick={() => (generatorOpen = true)}>
			<Sparkles class="h-4 w-4" />
			{$t('seasons.generator.open')}
		</Button>
	{/snippet}
</PageHeader>

<AiQuizGeneratorSheet
	open={generatorOpen}
	onClose={() => (generatorOpen = false)}
	onGenerated={() => void load()}
	onOpenQuiz={(id) => {
		generatorOpen = false;
		query.set({ quiz: id });
	}}
/>

<Tabs.Root value={params.status || 'all'} onValueChange={(value) => query.set({ status: value === 'all' ? '' : value })} class="mb-4">
	<Tabs.List class="h-auto max-w-full flex-wrap justify-start">
		<Tabs.Trigger value="all">{$t('admin.quizzes.filter.all')}</Tabs.Trigger>
		{#each STATUSES as status (status)}
			<Tabs.Trigger value={status} class="gap-1.5">
				{$t(`admin.quizzes.filter.${status}`)}
				{#if status === 'PendingApproval' && adminBadges.counts.pendingReview > 0}
					<span class="rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary tabular-nums">{adminBadges.counts.pendingReview}</span>
				{/if}
			</Tabs.Trigger>
		{/each}
	</Tabs.List>
</Tabs.Root>

<DataTable
	{columns}
	data={result?.items ?? []}
	getRowId={(q) => q.id}
	total={result?.totalCount ?? 0}
	page={params.page}
	pageSize={params.pageSize}
	{loading}
	sort={params.sort}
	dir={params.dir}
	onSortChange={(sort, dir) => query.set({ sort, dir })}
	onPageChange={(p) => query.set({ page: p })}
	onPageSizeChange={(size) => query.set({ pageSize: size })}
	onRowClick={openQuiz}
	activeRowId={openQuizId}
	selectable={isReviewQueue}
	storageKey="quizzes"
	emptyTitle={isReviewQueue ? $t('admin.quizzes.reviewEmpty') : params.search ? $t('admin.quizzes.noResults') : $t('admin.quizzes.empty')}
	emptyDescription={isReviewQueue ? $t('admin.quizzes.reviewEmptyDescription') : undefined}
>
	{#snippet toolbar()}
		<DataTableSearch
			value={params.search}
			placeholder={$t('admin.quizzes.searchPlaceholder')}
			onSearch={(search) => query.set({ search }, { replace: true })}
		/>
	{/snippet}

	{#snippet bulkActions({ rows, clear })}
		<Button size="sm" onclick={async () => { await approveMany(rows); clear(); }}>
			<Check class="size-4" aria-hidden="true" />{$t('admin.quizzes.bulk.approve')}
		</Button>
	{/snippet}

	{#snippet mobileRow(quiz: AdminQuizSummary)}
		<div class="flex items-center gap-3">
			{@render cover(quiz)}
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-medium">{quiz.title}</p>
				<p class="truncate text-xs text-muted-foreground">
					{quiz.ownerDisplayName ?? quiz.ownerName ?? $t('admin.quizzes.systemOwner')} · {formatDate(quiz.createdAt, lang)}
				</p>
			</div>
			{@render statusCell(quiz)}
		</div>
	{/snippet}
</DataTable>

<QuizSheet
	quizId={openQuizId}
	summary={openSummary}
	onClose={() => query.set({ quiz: '', page: params.page }, { replace: true })}
	onChanged={load}
/>

{#snippet cover(quiz: AdminQuizSummary)}
	<div class="size-10 shrink-0 overflow-hidden rounded-md bg-muted">
		{#if quiz.coverImageThumbUrl}
			<img src={quiz.coverImageThumbUrl} alt="" class="h-full w-full object-cover" loading="lazy" />
		{:else}
			<div class="flex h-full items-center justify-center"><Music class="size-4 text-muted-foreground/60" aria-hidden="true" /></div>
		{/if}
	</div>
{/snippet}

{#snippet quizCell(quiz: AdminQuizSummary)}
	<div class="flex min-w-0 items-center gap-3">
		{@render cover(quiz)}
		<div class="min-w-0 max-w-md">
			<p class="truncate font-medium">{quiz.title}</p>
			<p class="truncate text-xs text-muted-foreground">
				{quiz.ownerDisplayName ?? quiz.ownerName ?? $t('admin.quizzes.systemOwner')}
			</p>
		</div>
	</div>
{/snippet}

{#snippet statusCell(quiz: AdminQuizSummary)}
	<div class="flex flex-col items-start gap-1">
		<QuizStatusBadge status={quiz.publicationStatus} />
		{#if quiz.publicationStatus === 'PendingApproval'}
			{@const review = reviews[quiz.id]}
			<StatusDot tone={verdictTone(review)} class="text-[11px]">
				{review ? `AI: ${$t(`admin.moderation.decision.${review.finalDecision}`)}` : $t('admin.moderation.review.notReviewed')}
			</StatusDot>
		{/if}
	</div>
{/snippet}

{#snippet ratingCell(quiz: AdminQuizSummary)}
	{#if quiz.averageRating && quiz.ratingCount}
		<span class="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
			<Star class="size-3.5 fill-warning text-warning" aria-hidden="true" />{quiz.averageRating.toFixed(1)}
			<span class="text-xs text-muted-foreground">({quiz.ratingCount})</span>
		</span>
	{:else}
		<span class="text-muted-foreground">–</span>
	{/if}
{/snippet}

{#snippet reportsCell(quiz: AdminQuizSummary)}
	{#if quiz.openReports}
		<span class="inline-flex items-center gap-1 font-medium text-destructive tabular-nums">
			<Flag class="size-3.5" aria-hidden="true" />{quiz.openReports}
		</span>
	{:else}
		<span class="text-muted-foreground">0</span>
	{/if}
{/snippet}

{#snippet dateCell(value: string)}
	<span class="whitespace-nowrap text-muted-foreground">{formatDate(value, lang)}</span>
{/snippet}

{#snippet actionsCell(quiz: AdminQuizSummary)}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon" class="size-8" aria-label={$t('admin.table.rowActions', { values: { name: quiz.title } })}>
					<Ellipsis class="size-4" aria-hidden="true" />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			<DropdownMenu.Item onclick={() => openQuiz(quiz)}>
				<PanelRight class="mr-2 size-4" aria-hidden="true" />{$t('admin.quizzes.actions.details')}
			</DropdownMenu.Item>
			{#if quiz.publicationStatus === 'PendingApproval'}
				<DropdownMenu.Item onclick={() => approveMany([quiz])}>
					<Check class="mr-2 size-4" aria-hidden="true" />{$t('admin.quizzes.actions.approve')}
				</DropdownMenu.Item>
			{/if}
			<DropdownMenu.Separator />
			<DropdownMenu.Item onclick={() => window.open(`/quiz/${quiz.id}?preview=1`, '_blank', 'noopener')}>
				<ExternalLink class="mr-2 size-4" aria-hidden="true" />{$t('admin.quizzes.actions.preview')}
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => goto(`/quizzes/${quiz.id}`)}>
				<Pencil class="mr-2 size-4" aria-hidden="true" />{$t('admin.quizzes.actions.openEditor')}
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}
