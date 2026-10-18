<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { getSongPlaybackFailures, getSongQuizzes, runSongPlaybackAction } from '$lib/api/song-failures';
	import type { SongPlaybackAction, SongPlaybackFailure, SongPlaybackFailuresPage, SongQuiz } from '$lib/types/admin';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import { DataTable, type AdminColumn } from '$lib/components/admin/data-table';
	import { renderSnippet } from '$lib/components/ui/data-table';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { toast } from 'svelte-sonner';
	import { CheckCheck, Ellipsis, ExternalLink, LoaderCircle, RefreshCw, VolumeX } from '@lucide/svelte';

	const PERIODS = ['7', '30'] as const;

	const query = createUrlQuery({ days: '7', page: '1', pageSize: '25', song: '' });

	const params = $derived({
		days: (query.get('days') === '30' ? 30 : 7) as 7 | 30,
		page: query.getNumber('page'),
		pageSize: Math.min(100, query.getNumber('pageSize'))
	});

	let data = $state<SongPlaybackFailuresPage | null>(null);
	let loading = $state(true);
	let busy = $state<string | null>(null);
	let requestId = 0;

	async function load() {
		const id = ++requestId;
		loading = true;
		const result = await getSongPlaybackFailures(params.days, params.page, params.pageSize);
		if (id !== requestId) return;
		if (result.success) data = result.data;
		else toast.error($t('admin.songFailures.toast.loadError'));
		loading = false;
	}

	const listKey = $derived(JSON.stringify(params));
	$effect(() => {
		void listKey;
		void load();
	});

	const lang = $derived($locale ?? 'sv');
	const openSong = $derived(data?.items.find((s) => s.songId === query.get('song')) ?? null);

	// The quizzes that use the open song, loaded when the sheet opens
	let quizzes = $state<SongQuiz[] | null>(null);
	$effect(() => {
		const songId = openSong?.songId;
		quizzes = null;
		if (!songId) return;
		void getSongQuizzes(songId).then((result) => {
			if (openSong?.songId === songId) quizzes = result.success ? result.data : [];
		});
	});

	async function run(song: SongPlaybackFailure, action: SongPlaybackAction) {
		if (action === 'remove-preview') {
			const ok = await askConfirm({
				title: $t('admin.songFailures.removeDialog.title'),
				description: $t('admin.songFailures.removeDialog.description', { values: { title: song.title } }),
				confirmLabel: $t('admin.songFailures.actions.removePreview'),
				destructive: true
			});
			if (!ok) return;
		}
		busy = `${song.songId}:${action}`;
		const result = await runSongPlaybackAction(song.songId, action);
		busy = null;
		if (!result.success) {
			toast.error($t('admin.songFailures.toast.actionError'));
			return;
		}
		if (action === 'refresh-preview') {
			toast.success(
				result.data.hasPreview
					? $t('admin.songFailures.toast.refreshed', { values: { host: result.data.previewHost ?? '' } })
					: $t('admin.songFailures.toast.noPreviewFound')
			);
		} else if (action === 'remove-preview') {
			toast.success($t('admin.songFailures.toast.removed'));
		} else {
			toast.success($t('admin.songFailures.toast.resolved'));
			if (query.get('song') === song.songId) query.set({ song: '', page: params.page }, { replace: true });
		}
		void adminBadges.refresh();
		await load();
	}

	const typeLabel = (type: string) => $t(`admin.songFailures.errorTypes.${type}`);
	const sourceLabel = (source: string) => $t(`admin.songFailures.sources.${source}`);
	const entries = (counts: Record<string, number>) => Object.entries(counts).sort((a, b) => b[1] - a[1]);

	const columns: AdminColumn<SongPlaybackFailure>[] = $derived([
		{
			id: 'song',
			meta: { label: $t('admin.songFailures.table.song') },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(songCell, row.original)
		},
		{
			id: 'failures',
			meta: { label: $t('admin.songFailures.table.failures') },
			cell: ({ row }) => renderSnippet(failuresCell, row.original)
		},
		{
			id: 'sources',
			meta: { label: $t('admin.songFailures.table.sources') },
			cell: ({ row }) => renderSnippet(sourcesCell, row.original)
		},
		{
			id: 'preview',
			meta: { label: $t('admin.songFailures.table.preview') },
			cell: ({ row }) => renderSnippet(previewCell, row.original)
		},
		{
			id: 'quizzes',
			meta: { label: $t('admin.songFailures.table.quizzes'), class: 'text-right' },
			cell: ({ row }) => renderSnippet(quizCountCell, row.original)
		},
		{
			id: 'last',
			meta: { label: $t('admin.songFailures.table.last'), class: 'text-right' },
			cell: ({ row }) => renderSnippet(lastCell, row.original)
		},
		{
			id: 'actions',
			meta: { label: '', class: 'w-10' },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(actionsCell, row.original)
		}
	]);
</script>

<PageHeader title={$t('admin.songFailures.title')} description={$t('admin.songFailures.description')}>
	{#snippet actions()}
		<ToggleGroup.Root
			type="single"
			variant="outline"
			size="sm"
			value={String(params.days)}
			onValueChange={(value) => value && query.set({ days: value })}
			aria-label={$t('admin.songFailures.period')}
		>
			{#each PERIODS as period (period)}
				<ToggleGroup.Item value={period} class="px-3 data-[state=on]:bg-accent data-[state=on]:font-semibold">
					{$t('admin.dashboard.days', { values: { days: period } })}
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	{/snippet}
</PageHeader>

<DataTable
	{columns}
	data={data?.items ?? []}
	getRowId={(s) => s.songId}
	total={data?.totalCount ?? 0}
	page={params.page}
	pageSize={params.pageSize}
	{loading}
	onPageChange={(p) => query.set({ page: p })}
	onPageSizeChange={(size) => query.set({ pageSize: size })}
	onRowClick={(s) => query.set({ song: s.songId, page: params.page })}
	activeRowId={query.get('song') || null}
	emptyTitle={$t('admin.songFailures.empty')}
	emptyDescription={$t('admin.songFailures.emptyDescription')}
	storageKey="song-failures"
>
	{#snippet mobileRow(song: SongPlaybackFailure)}
		<div class="space-y-1">
			<div class="flex items-center gap-2">
				<span class="truncate text-sm font-semibold">{song.title}</span>
				<span class="ml-auto shrink-0 text-sm font-semibold tabular-nums text-destructive">{song.failures}</span>
			</div>
			<p class="truncate text-sm text-muted-foreground">{song.artist}</p>
			<p class="text-xs text-muted-foreground">
				{song.hasPreview ? song.currentPreviewHost : $t('admin.songFailures.noPreview')} · {formatRelativeTime(song.lastFailedAt, lang)}
			</p>
		</div>
	{/snippet}
</DataTable>

<Sheet.Root
	open={!!openSong}
	onOpenChange={(open) => !open && query.set({ song: '', page: params.page }, { replace: true })}
>
	<Sheet.Content class="w-full sm:max-w-lg">
		{#if openSong}
			{@const song = openSong}
			<Sheet.Header>
				<Sheet.Title class="pr-6">{song.title}</Sheet.Title>
				<Sheet.Description>{song.artist}</Sheet.Description>
			</Sheet.Header>
			<div class="flex-1 space-y-6 overflow-y-auto px-4">
				<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
					<dt class="text-muted-foreground">{$t('admin.songFailures.table.failures')}</dt>
					<dd class="font-semibold tabular-nums">{song.failures}</dd>
					<dt class="text-muted-foreground">{$t('admin.songFailures.table.last')}</dt>
					<dd>{formatDateTime(song.lastFailedAt, lang)}</dd>
					<dt class="text-muted-foreground">{$t('admin.songFailures.sheet.types')}</dt>
					<dd class="flex flex-wrap gap-1">
						{#each entries(song.errorTypes) as [type, count] (type)}
							<Badge variant="secondary">{typeLabel(type)} · {count}</Badge>
						{/each}
					</dd>
					<dt class="text-muted-foreground">{$t('admin.songFailures.table.sources')}</dt>
					<dd class="flex flex-wrap gap-1">
						{#each entries(song.sources) as [source, count] (source)}
							<Badge variant="outline">{sourceLabel(source)} · {count}</Badge>
						{/each}
					</dd>
					<dt class="text-muted-foreground">{$t('admin.songFailures.sheet.failedHosts')}</dt>
					<dd class="break-all font-mono text-xs leading-5">{song.failedHosts.join(', ') || '–'}</dd>
					<dt class="text-muted-foreground">{$t('admin.songFailures.table.preview')}</dt>
					<dd class="break-all font-mono text-xs leading-5">{song.currentPreviewHost ?? $t('admin.songFailures.noPreview')}</dd>
				</dl>

				<section class="space-y-2">
					<h3 class="text-sm font-semibold">
						{$t('admin.songFailures.sheet.quizzes', { values: { count: song.quizCount } })}
					</h3>
					{#if quizzes === null}
						<div class="space-y-2">
							<Skeleton class="h-9 w-full" />
							<Skeleton class="h-9 w-full" />
						</div>
					{:else if quizzes.length === 0}
						<p class="text-sm text-muted-foreground">{$t('admin.songFailures.sheet.noQuizzes')}</p>
					{:else}
						<ul class="divide-y rounded-lg border">
							{#each quizzes as quiz (quiz.id)}
								<li>
									<a
										href="/admin/quizzes?quiz={quiz.id}"
										class="flex min-h-11 items-center gap-2 px-3 py-2 text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									>
										<span class="min-w-0 flex-1 truncate">{quiz.title}</span>
										{#if quiz.isPartyOnly}<Badge variant="outline">{$t('admin.songFailures.sheet.party')}</Badge>{/if}
										<Badge variant="secondary">{$t(`admin.songFailures.status.${quiz.publicationStatus}`)}</Badge>
										<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
									</a>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			</div>
			<Sheet.Footer class="flex-row flex-wrap justify-end gap-2 border-t">
				<Button
					variant="ghost"
					class="mr-auto text-destructive hover:text-destructive"
					disabled={!song.hasPreview || busy !== null}
					onclick={() => run(song, 'remove-preview')}
				>
					<VolumeX class="size-4" aria-hidden="true" />{$t('admin.songFailures.actions.removePreview')}
				</Button>
				<Button variant="outline" disabled={busy !== null} onclick={() => run(song, 'resolve')}>
					<CheckCheck class="size-4" aria-hidden="true" />{$t('admin.songFailures.actions.resolve')}
				</Button>
				<Button disabled={busy !== null} onclick={() => run(song, 'refresh-preview')}>
					{#if busy === `${song.songId}:refresh-preview`}
						<LoaderCircle class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
					{:else}
						<RefreshCw class="size-4" aria-hidden="true" />
					{/if}
					{$t('admin.songFailures.actions.refreshPreview')}
				</Button>
			</Sheet.Footer>
		{/if}
	</Sheet.Content>
</Sheet.Root>

{#snippet songCell(song: SongPlaybackFailure)}
	<div class="min-w-0">
		<p class="truncate font-medium">{song.title}</p>
		<p class="truncate text-sm text-muted-foreground">{song.artist}</p>
	</div>
{/snippet}

{#snippet failuresCell(song: SongPlaybackFailure)}
	<div class="flex flex-wrap items-center gap-1.5">
		<span class="font-semibold tabular-nums text-destructive">{song.failures}</span>
		{#each entries(song.errorTypes).slice(0, 2) as [type] (type)}
			<Badge variant="secondary" class="font-normal">{typeLabel(type)}</Badge>
		{/each}
	</div>
{/snippet}

{#snippet sourcesCell(song: SongPlaybackFailure)}
	<span class="text-sm text-muted-foreground">{entries(song.sources).map(([s]) => sourceLabel(s)).join(', ')}</span>
{/snippet}

{#snippet previewCell(song: SongPlaybackFailure)}
	{#if song.hasPreview}
		<span class="font-mono text-xs">{song.currentPreviewHost}</span>
	{:else}
		<Badge variant="outline" class="text-muted-foreground">{$t('admin.songFailures.noPreview')}</Badge>
	{/if}
{/snippet}

{#snippet quizCountCell(song: SongPlaybackFailure)}
	<span class="tabular-nums">{song.quizCount}</span>
{/snippet}

{#snippet lastCell(song: SongPlaybackFailure)}
	<span class="whitespace-nowrap text-muted-foreground">{formatRelativeTime(song.lastFailedAt, lang)}</span>
{/snippet}

{#snippet actionsCell(song: SongPlaybackFailure)}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					variant="ghost"
					size="icon-sm"
					aria-label={$t('admin.table.rowActions', { values: { name: song.title } })}
				>
					<Ellipsis class="size-4" aria-hidden="true" />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			<DropdownMenu.Item onclick={() => run(song, 'refresh-preview')}>
				<RefreshCw class="size-4" aria-hidden="true" />{$t('admin.songFailures.actions.refreshPreview')}
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => run(song, 'resolve')}>
				<CheckCheck class="size-4" aria-hidden="true" />{$t('admin.songFailures.actions.resolve')}
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item disabled={!song.hasPreview} class="text-destructive" onclick={() => run(song, 'remove-preview')}>
				<VolumeX class="size-4" aria-hidden="true" />{$t('admin.songFailures.actions.removePreview')}
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}
