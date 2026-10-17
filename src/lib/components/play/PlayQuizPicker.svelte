<script lang="ts">
	import { untrack } from 'svelte';
	import { t } from '$lib/i18n';
	import { getPublicQuizzes } from '$lib/api/quizzes';
	import { coverImage } from '$lib/utils/cover-image';
	import { estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import StarRating from '$lib/components/app/StarRating.svelte';
	import CreateQuizCard from './CreateQuizCard.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { trackFunnel } from '$lib/analytics';
	import { registerUrl } from '$lib/utils/redirect';
	import { createTarget } from '$lib/utils/play-wizard';
	import type { PublicQuizSort, PublicQuizSummary, QuizKind } from '$lib/types/api';
	import { ChevronRight, Lightbulb, Music, Search } from '@lucide/svelte';

	interface Props {
		kind: QuizKind;
		/** Where a quiz is played (solo, host with phones or paper). */
		hrefFor: (quiz: PublicQuizSummary) => string;
		onpick?: (quiz: PublicQuizSummary) => void;
		/** Playing together (adds the "make the night personal" hint to the create card). */
		group?: boolean;
	}

	let { kind, hrefFor, onpick, group = false }: Props = $props();

	const type = $derived(kind === 'Trivia' ? 'trivia' : 'music');
	const createHref = $derived(auth.isAuthenticated ? createTarget(type) : registerUrl(createTarget(type)));

	const PAGE_SIZE = 12;
	const SEARCH_DELAY_MS = 300;

	let search = $state('');
	let sort = $state<PublicQuizSort>('top_rated');
	let quizzes = $state<PublicQuizSummary[]>([]);
	let page = $state(1);
	let hasMore = $state(false);
	let loading = $state(true);
	let failed = $state(false);
	/** The search the current results belong to (not what's being typed right now). */
	let loadedSearch = $state('');
	let requestId = 0;
	let searchTimer: ReturnType<typeof setTimeout> | undefined;

	async function load(nextPage: number, append: boolean) {
		const id = ++requestId;
		loading = true;
		failed = false;
		const result = await getPublicQuizzes({
			page: nextPage,
			pageSize: PAGE_SIZE,
			search: search.trim() || undefined,
			sort,
			kind
		});
		if (id !== requestId) return;
		loading = false;
		if (!result.success) {
			failed = true;
			return;
		}
		// Top rated only lists quizzes with enough votes; with few votes in the site, fall back to the newest
		if (!append && sort === 'top_rated' && result.data.items.length === 0 && !search.trim()) {
			sort = 'latest';
			return load(1, false);
		}
		quizzes = append ? [...quizzes, ...result.data.items] : result.data.items;
		loadedSearch = search.trim();
		page = nextPage;
		hasMore = result.data.hasNextPage;
	}

	// Reload when the kind or the sort changes
	$effect(() => {
		void kind;
		void sort;
		untrack(() => load(1, false));
	});

	function onSearchInput() {
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => load(1, false), SEARCH_DELAY_MS);
	}
</script>

<div class="space-y-4">
	<div class="flex flex-col gap-2 sm:flex-row">
		<div class="relative min-w-0 flex-1">
			<Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
			<Input
				type="search"
				bind:value={search}
				oninput={onSearchInput}
				placeholder={$t('playWizard.picker.searchPlaceholder')}
				aria-label={$t('playWizard.picker.searchPlaceholder')}
				class="pl-9"
			/>
		</div>
		<div class="flex shrink-0 rounded-lg border bg-muted/50 p-1" role="group" aria-label={$t('playWizard.picker.sortLabel')}>
			{#each [{ value: 'top_rated', key: 'popular' }, { value: 'latest', key: 'latest' }] as option (option.value)}
				<button
					type="button"
					aria-pressed={sort === option.value}
					onclick={() => (sort = option.value as PublicQuizSort)}
					class="flex-1 rounded-md px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring {sort ===
					option.value
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{$t(`playWizard.picker.sort.${option.key}`)}
				</button>
			{/each}
		</div>
	</div>

	{#if failed}
		<div class="rounded-xl border border-dashed p-6 text-center">
			<p class="text-muted-foreground">{$t('playWizard.picker.loadError')}</p>
			<Button variant="outline" size="sm" class="mt-3" onclick={() => load(1, false)}>{$t('playWizard.picker.retry')}</Button>
		</div>
	{:else if loading && quizzes.length === 0}
		<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy="true">
			{#each { length: 4 } as _, i (i)}
				<li><Skeleton class="h-20 w-full rounded-xl" /></li>
			{/each}
		</ul>
	{:else if quizzes.length === 0}
		<!-- Nothing to play: suggest making it instead (a trivia search becomes the topic) -->
		<div class="space-y-3">
			<p class="text-center text-muted-foreground">
				{loadedSearch ? $t('playWizard.picker.noResults') : $t('playWizard.picker.empty')}
			</p>
			<div class="mx-auto max-w-md">
				<CreateQuizCard {type} {group} source="empty_search" query={loadedSearch} />
			</div>
		</div>
	{:else}
		<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#if !loadedSearch}
				<li class="min-w-0"><CreateQuizCard {type} {group} source="list_card" /></li>
			{/if}
			{#each quizzes as quiz (quiz.id)}
				<li class="min-w-0">
					<a
						href={hrefFor(quiz)}
						onclick={() => onpick?.(quiz)}
						class="group flex items-center gap-3 rounded-xl border bg-card p-2.5 transition-colors hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<div class="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
							{#if quiz.coverImageThumbUrl}
								<img
									{...coverImage(quiz.coverImageThumbUrl, [96, 192], '64px')}
									alt=""
									width="64"
									height="64"
									loading="lazy"
									class="h-full w-full object-cover"
								/>
							{:else}
								{@const Icon = kind === 'Trivia' ? Lightbulb : Music}
								<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
									<Icon class="size-6 text-muted-foreground/60" aria-hidden="true" />
								</div>
							{/if}
						</div>
						<div class="min-w-0 flex-1">
							<p class="line-clamp-2 font-semibold leading-snug group-hover:text-primary">{quiz.title}</p>
							<p class="mt-0.5 truncate text-sm text-muted-foreground">
								{kind === 'Trivia'
									? $t('mc.questionCount', { values: { count: quiz.questionCount } })
									: $t('ux.quizPage.songs', { values: { count: quiz.questionCount } })}
								· {$t('quizLength.soloShort', { values: { solo: estimateSoloMinutes(quiz.questionCount) } })}
							</p>
							{#if quiz.ratingCount && quiz.ratingCount > 0}
								<StarRating value={quiz.ratingAverage ?? null} count={quiz.ratingCount} size="sm" />
							{/if}
						</div>
						<ChevronRight class="size-5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
					</a>
				</li>
			{/each}
		</ul>
		{#if hasMore}
			<div class="text-center">
				<Button variant="outline" onclick={() => load(page + 1, true)} disabled={loading}>
					{$t('playWizard.picker.more')}
				</Button>
			</div>
		{:else}
			<!-- End of the list: a quiet way out for those who didn't find the right one -->
			<p class="text-center text-sm text-muted-foreground">
				{$t('playWizard.create.endOfList')}
				<a
					href={createHref}
					onclick={() => trackFunnel('play_create_cta', { source: 'end_of_list', kind: type, signedIn: auth.isAuthenticated })}
					class="inline-flex min-h-10 items-center font-medium text-primary underline-offset-4 hover:underline"
				>
					{$t('playWizard.create.endOfListLink')} →
				</a>
			</p>
		{/if}
	{/if}
</div>
