<script lang="ts">
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import QuizStatusBadge from '$lib/components/admin/QuizStatusBadge.svelte';
	import AiQuizGeneratorSheet from '$lib/components/admin/AiQuizGeneratorSheet.svelte';
	import * as Card from '$lib/components/ui/card';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Command from '$lib/components/ui/command';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { ArrowDown, ArrowUp, ExternalLink, ListOrdered, Loader2, Music, Sparkles, Trash2 } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { SEASONS, daysUntilSeason, isSeasonActive, type MonthDay, type Season } from '$lib/seasons';
	import { getAdminSeasonQuizzes, getAdminSeasons, setAdminSeasonQuizzes } from '$lib/api/seasons';
	import { getAllQuizzes } from '$lib/api/admin';
	import { translateError } from '$lib/utils/translate-error';
	import type { AdminSeason, AdminSeasonQuiz } from '$lib/types/seasons';
	import type { AdminQuizSummary, PublicationStatus } from '$lib/types/api';

	const SEARCH_DEBOUNCE_MS = 250;

	let seasons = $state<AdminSeason[]>([]);
	let loading = $state(true);
	const now = new Date();

	// Manage sheet
	let managing = $state<Season | null>(null);
	let items = $state<AdminSeasonQuiz[]>([]);
	let savedIds = $state<string[]>([]);
	let itemsLoading = $state(false);
	let saving = $state(false);
	let search = $state('');
	let results = $state<AdminQuizSummary[]>([]);
	let searching = $state(false);
	let searchTimer: ReturnType<typeof setTimeout> | null = null;

	// AI generator
	let generatorOpen = $state(false);
	let generatorSeason = $state<string | null>(null);

	const dirty = $derived(items.map((i) => i.quizId).join(',') !== savedIds.join(','));
	const lang = $derived($locale ?? 'sv');

	async function loadSeasons() {
		const response = await getAdminSeasons();
		loading = false;
		if (response.success) seasons = response.data;
		else toast.error($t('seasons.admin.loadFailed'), { description: translateError(response.error) });
	}

	onMount(loadSeasons);

	function stats(slug: string) {
		return seasons.find((s) => s.slug === slug) ?? { quizCount: 0, publishedCount: 0 };
	}

	function formatMonthDay([month, day]: MonthDay) {
		return new Date(Date.UTC(2026, month - 1, day)).toLocaleDateString(lang, {
			day: 'numeric',
			month: 'short',
			timeZone: 'UTC'
		});
	}

	async function openManage(season: Season) {
		managing = season;
		itemsLoading = true;
		search = '';
		results = [];
		const response = await getAdminSeasonQuizzes(season.slug);
		itemsLoading = false;
		if (response.success) {
			items = response.data;
			savedIds = response.data.map((i) => i.quizId);
			void runSearch('');
		} else {
			toast.error($t('seasons.admin.loadFailed'), { description: translateError(response.error) });
		}
	}

	async function closeManage() {
		if (dirty) {
			const discard = await askConfirm({
				title: $t('seasons.admin.discardTitle'),
				description: $t('seasons.admin.discardDescription'),
				confirmLabel: $t('seasons.admin.discardConfirm'),
				destructive: true
			});
			if (!discard) return;
		}
		managing = null;
		items = [];
		savedIds = [];
	}

	function onSearchInput(value: string) {
		search = value;
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => runSearch(value), SEARCH_DEBOUNCE_MS);
	}

	async function runSearch(value: string) {
		searching = true;
		const response = await getAllQuizzes({
			page: 1,
			pageSize: 8,
			status: 'Approved',
			search: value.trim() || undefined,
			sort: 'plays',
			dir: 'desc'
		});
		searching = false;
		if (response.success) results = response.data.items;
	}

	function add(quiz: AdminQuizSummary) {
		if (items.some((i) => i.quizId === quiz.id)) return;
		items = [
			...items,
			{
				quizId: quiz.id,
				title: quiz.title,
				publicationStatus: quiz.publicationStatus,
				ownerDisplayName: quiz.ownerDisplayName ?? null,
				coverImageThumbUrl: quiz.coverImageThumbUrl ?? null,
				songCount: quiz.songCount ?? quiz.questionCount,
				sortOrder: items.length,
				addedOnUtc: new Date().toISOString()
			}
		];
	}

	function move(index: number, delta: number) {
		const target = index + delta;
		if (target < 0 || target >= items.length) return;
		const next = [...items];
		[next[index], next[target]] = [next[target], next[index]];
		items = next;
	}

	function remove(index: number) {
		items = items.filter((_, i) => i !== index);
	}

	async function save() {
		if (!managing) return;
		saving = true;
		const response = await setAdminSeasonQuizzes(
			managing.slug,
			items.map((i) => i.quizId)
		);
		saving = false;
		if (!response.success) {
			toast.error($t('seasons.admin.saveFailed'), { description: translateError(response.error) });
			return;
		}
		items = response.data;
		savedIds = response.data.map((i) => i.quizId);
		toast.success($t('seasons.admin.saved'));
		void loadSeasons();
	}

	function openGenerator(slug: string | null) {
		generatorSeason = slug;
		generatorOpen = true;
	}

	function onGenerated() {
		void loadSeasons();
		if (managing) void openManage(managing);
	}
</script>

<PageHeader title={$t('seasons.admin.pageTitle')} description={$t('seasons.admin.description')}>
	{#snippet actions()}
		<Button onclick={() => openGenerator(null)}>
			<Sparkles class="h-4 w-4" />
			{$t('seasons.generator.open')}
		</Button>
	{/snippet}
</PageHeader>

<div class="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
	{#each SEASONS as season (season.slug)}
		{@const active = isSeasonActive(season, now)}
		{@const days = daysUntilSeason(season, now)}
		{@const count = stats(season.slug)}
		<Card.Root class="flex flex-col">
			<Card.Header class="flex flex-row items-start gap-3 space-y-0">
				<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
					<season.icon class="h-5 w-5" />
				</span>
				<div class="min-w-0 flex-1 space-y-1">
					<Card.Title class="flex flex-wrap items-center gap-2 text-base">
						{$t(`seasons.${season.slug}.name`)}
						{#if active}
							<Badge class="bg-primary/15 text-primary hover:bg-primary/15">{$t('seasons.admin.active')}</Badge>
						{:else}
							<Badge variant="outline" class="font-normal">{$t('seasons.admin.upcoming', { values: { days } })}</Badge>
						{/if}
					</Card.Title>
					<Card.Description>
						{$t('seasons.admin.window', {
							values: { start: formatMonthDay(season.start), end: formatMonthDay(season.end) }
						})}
					</Card.Description>
				</div>
			</Card.Header>
			<Card.Content class="flex-1">
				{#if loading}
					<Skeleton class="h-4 w-40" />
				{:else}
					<p class="text-sm text-muted-foreground">
						{$t('seasons.admin.counts', { values: { published: count.publishedCount, total: count.quizCount } })}
					</p>
				{/if}
			</Card.Content>
			<Card.Footer class="flex flex-wrap gap-2">
				<Button size="sm" onclick={() => openManage(season)}>
					<ListOrdered class="h-4 w-4" />
					{$t('seasons.admin.manage')}
				</Button>
				<Button size="sm" variant="outline" onclick={() => openGenerator(season.slug)}>
					<Sparkles class="h-4 w-4" />
					{$t('seasons.generator.open')}
				</Button>
				<Button size="sm" variant="ghost" href="/{season.slug}" target="_blank" rel="noopener">
					<ExternalLink class="h-4 w-4" />
					{$t('seasons.admin.viewPage')}
				</Button>
			</Card.Footer>
		</Card.Root>
	{/each}
</div>

<Sheet.Root open={!!managing} onOpenChange={(open) => !open && closeManage()}>
	<Sheet.Content class="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl">
		{#if managing}
			<Sheet.Header class="border-b p-6">
				<Sheet.Title class="flex items-center gap-2">
					<managing.icon class="h-5 w-5 text-primary" />
					{$t(`seasons.${managing.slug}.name`)}
				</Sheet.Title>
				<Sheet.Description>{$t('seasons.admin.sheetDescription')}</Sheet.Description>
			</Sheet.Header>

			<div class="space-y-6 p-6">
				<!-- Current list -->
				<section class="space-y-2" aria-label={$t('seasons.admin.manage')}>
					{#if itemsLoading}
						{#each { length: 3 } as _, i (i)}
							<Skeleton class="h-14 w-full" />
						{/each}
					{:else if items.length === 0}
						<p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
							{$t('seasons.admin.empty')}
						</p>
					{:else}
						<ol class="space-y-2">
							{#each items as item, i (item.quizId)}
								<li class="flex items-center gap-3 rounded-lg border bg-card p-2 pr-1">
									<span class="w-5 text-center text-xs tabular-nums text-muted-foreground">{i + 1}</span>
									{#if item.coverImageThumbUrl}
										<img src={item.coverImageThumbUrl} alt="" class="h-10 w-14 shrink-0 rounded object-cover" />
									{:else}
										<span class="flex h-10 w-14 shrink-0 items-center justify-center rounded bg-muted">
											<Music class="h-4 w-4 text-muted-foreground" />
										</span>
									{/if}
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-medium">{item.title}</p>
										<div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
											<QuizStatusBadge status={item.publicationStatus as PublicationStatus} />
											<span>{$t('seasons.admin.songs', { values: { count: item.songCount } })}</span>
											{#if item.publicationStatus !== 'Approved'}
												<span>{$t('seasons.admin.pendingNote')}</span>
											{/if}
										</div>
									</div>
									<div class="flex shrink-0">
										<Button variant="ghost" size="icon" class="h-8 w-8" aria-label={$t('seasons.admin.moveUp')} disabled={i === 0} onclick={() => move(i, -1)}>
											<ArrowUp class="h-4 w-4" />
										</Button>
										<Button variant="ghost" size="icon" class="h-8 w-8" aria-label={$t('seasons.admin.moveDown')} disabled={i === items.length - 1} onclick={() => move(i, 1)}>
											<ArrowDown class="h-4 w-4" />
										</Button>
										<Button variant="ghost" size="icon" class="h-8 w-8 text-destructive hover:text-destructive" aria-label={$t('seasons.admin.remove')} onclick={() => remove(i)}>
											<Trash2 class="h-4 w-4" />
										</Button>
									</div>
								</li>
							{/each}
						</ol>
					{/if}
				</section>

				<!-- Add published quizzes -->
				<section class="space-y-2">
					<h3 class="text-sm font-medium">{$t('seasons.admin.addQuiz')}</h3>
					<Command.Root shouldFilter={false} class="rounded-lg border">
						<Command.Input
							placeholder={$t('seasons.admin.searchPlaceholder')}
							value={search}
							oninput={(event) => onSearchInput(event.currentTarget.value)}
						/>
						<Command.List class="max-h-64">
							{#if searching && results.length === 0}
								<Command.Loading>
									<div class="flex justify-center p-4"><Loader2 class="h-4 w-4 animate-spin text-muted-foreground" /></div>
								</Command.Loading>
							{:else}
								<Command.Empty>{$t('seasons.admin.searchEmpty')}</Command.Empty>
							{/if}
							{#each results as quiz (quiz.id)}
								{@const added = items.some((i) => i.quizId === quiz.id)}
								<Command.Item value={quiz.id} disabled={added} onSelect={() => add(quiz)} class="gap-3">
									<span class="min-w-0 flex-1 truncate">{quiz.title}</span>
									<span class="shrink-0 text-xs text-muted-foreground">
										{added
											? $t('seasons.admin.alreadyAdded')
											: $t('seasons.admin.songs', { values: { count: quiz.songCount ?? quiz.questionCount } })}
									</span>
								</Command.Item>
							{/each}
						</Command.List>
					</Command.Root>
				</section>
			</div>

			<div class="sticky bottom-0 flex items-center justify-between gap-2 border-t bg-background p-4">
				<Button variant="outline" size="sm" onclick={() => managing && openGenerator(managing.slug)}>
					<Sparkles class="h-4 w-4" />
					{$t('seasons.generator.open')}
				</Button>
				<div class="flex items-center gap-3">
					{#if dirty}
						<span class="text-xs text-muted-foreground">{$t('seasons.admin.unsaved')}</span>
					{/if}
					<Button onclick={save} disabled={!dirty || saving}>
						{#if saving}<Loader2 class="h-4 w-4 animate-spin" />{/if}
						{$t('seasons.admin.save')}
					</Button>
				</div>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<AiQuizGeneratorSheet
	open={generatorOpen}
	season={generatorSeason}
	onClose={() => (generatorOpen = false)}
	{onGenerated}
/>
