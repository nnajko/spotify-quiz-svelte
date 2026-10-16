<script lang="ts">
	import PageNav from '$lib/components/app/PageNav.svelte';
	import { t } from '$lib/i18n';
	import { trackSearch } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Search, Loader2 } from '@lucide/svelte';
	import { translateError } from '$lib/utils/translate-error';
	import ErrorState from '$lib/components/app/ErrorState.svelte';
	import PublicQuizCard from '$lib/components/app/PublicQuizCard.svelte';
	import SeasonPromo from '$lib/components/app/SeasonPromo.svelte';
	import { getPublicQuizzes } from '$lib/api/quizzes';
	import { getMyFavoriteIds, favoriteQuiz, unfavoriteQuiz } from '$lib/api/favorites';
	import { auth } from '$lib/stores/auth.svelte';
	import { toast } from 'svelte-sonner';
	import type { PublicQuizSummary, PublicQuizSort, QuizKind } from '$lib/types/api';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { SEO } from '$lib/components/seo';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Server data is the source of truth on first render (SSR) and after link navigations such as
	// the no-JS ?page=N links. These are writable deriveds: client-side filtering reassigns them,
	// and a new `data` from a navigation resets them.
	let quizzes = $derived<PublicQuizSummary[]>(data.quizzes);
	let totalCount = $derived(data.totalCount);
	let currentPage = $derived(data.page);
	let firstPage = $derived(data.page);
	let hasMore = $derived(data.hasNextPage);
	let loadError = $derived<string | null>(data.loadFailed ? '' : null);
	let searchQuery = $derived(data.search);
	let sort = $derived<PublicQuizSort>(data.sort);
	let kind = $derived<QuizKind | null>(data.kind);
	let isLoading = $state(false);
	let isLoadingMore = $state(false);
	let favoritedIds = $state<Set<string>>(new Set());
	let togglingFavoriteId = $state<string | null>(null);

	const PAGE_SIZE = 12;

	const isFiltered = $derived(searchQuery.trim() !== '' || sort !== 'latest' || kind !== null);

	/** Builds an /explore URL for the current filters, optionally at a given page. */
	function exploreHref(pageNumber?: number): string {
		const params = new URLSearchParams();
		if (searchQuery.trim()) params.set('q', searchQuery.trim());
		if (sort !== 'latest') params.set('sort', sort);
		if (kind) params.set('kind', kind);
		if (pageNumber && pageNumber > 1) params.set('page', String(pageNumber));
		const query = params.toString();
		return query ? `/explore?${query}` : '/explore';
	}

	// Shallow URL update: keeps filters shareable without re-running the server load.
	function syncFiltersToUrl() {
		replaceState(exploreHref(), page.state);
	}

	async function loadQuizzes(pageNumber = 1, append = false) {
		if (append) {
			isLoadingMore = true;
		} else {
			isLoading = true;
		}
		loadError = null;

		const result = await getPublicQuizzes({
			page: pageNumber,
			pageSize: PAGE_SIZE,
			search: searchQuery.trim() || undefined,
			sort,
			kind: kind ?? undefined
		});

		if (result.success) {
			quizzes = append ? [...quizzes, ...result.data.items] : result.data.items;
			if (!append) firstPage = result.data.page;
			currentPage = result.data.page;
			hasMore = result.data.hasNextPage;
			totalCount = result.data.totalCount;
		} else {
			loadError = translateError(result.error);
		}

		isLoading = false;
		isLoadingMore = false;
	}

	function handleSearch() {
		syncFiltersToUrl();
		loadQuizzes(1, false);
		if (searchQuery.trim()) {
			trackSearch(searchQuery.trim());
		}
	}

	function loadMore(event: MouseEvent) {
		// With JS, append in place; without JS the link navigates to the next page.
		event.preventDefault();
		loadQuizzes(currentPage + 1, true);
	}

	// Debounced search
	let searchTimeout: ReturnType<typeof setTimeout>;
	function onSearchInput() {
		clearTimeout(searchTimeout);
		searchTimeout = setTimeout(handleSearch, 300);
	}

	async function toggleFavorite(quiz: PublicQuizSummary) {
		if (!auth.user) {
			toast.info($t('favorites.loginPrompt'));
			return;
		}
		if (togglingFavoriteId) return;
		togglingFavoriteId = quiz.id;
		const wasFavorited = favoritedIds.has(quiz.id);
		const result = wasFavorited
			? await unfavoriteQuiz(quiz.id)
			: await favoriteQuiz(quiz.id);
		if (result.success) {
			const next = new Set(favoritedIds);
			if (result.data.favorited) next.add(quiz.id);
			else next.delete(quiz.id);
			favoritedIds = next;
			// Update the card's count in-place so we don't need to refetch the whole list.
			quiz.favoriteCount = result.data.count;
			quizzes = [...quizzes];
		} else {
			toast.error(translateError(result.error));
		}
		togglingFavoriteId = null;
	}

	function setKind(value: QuizKind | null) {
		kind = value;
		syncFiltersToUrl();
		loadQuizzes(1, false);
	}

	function handleSortChange(event: Event) {
		const target = event.target as HTMLSelectElement;
		sort = target.value as PublicQuizSort;
		syncFiltersToUrl();
		loadQuizzes(1, false);
	}

	onMount(async () => {
		// Bulk-fetch the user's favorite IDs so cards render the bookmark icon in the right state.
		await auth.whenReady();
		if (auth.user) {
			const favIds = await getMyFavoriteIds();
			if (favIds.success) {
				favoritedIds = new Set(favIds.data);
			}
		}
	});
</script>

<SEO
	title={firstPage > 1 && !isFiltered
		? `${$t('explore.heading')} – ${$t('explore.pageNumber', { values: { page: firstPage } })}`
		: $t('explore.pageTitle')}
	description={$t('seo.explore.description')}
	url={firstPage > 1 && !isFiltered ? `/explore?page=${firstPage}` : '/explore'}
/>

<!-- Filtered/sorted/searched variants share content with the canonical /explore. The
	canonical link already points there, but explicitly noindex'ing parameter URLs makes
	Google's signal unambiguous. `follow` so quiz-card links are still discovered. -->
<svelte:head>
	{#if isFiltered}
		<meta name="robots" content="noindex, follow" />
	{/if}
</svelte:head>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main class="flex-1">
		<div class="container py-8 md:py-12">
			<!-- Header -->
			<div class="mb-8 text-center">
				<h1 class="text-3xl font-bold tracking-tight md:text-4xl">
					{$t('explore.heading')}
				</h1>
				<p class="mt-2 text-lg text-muted-foreground">
					{$t('explore.description')}
				</p>
			</div>

			{#if data.activeSeasons.length > 0}
				<div class="mx-auto mb-6 grid max-w-3xl gap-3 {data.activeSeasons.length > 1 ? 'sm:grid-cols-2' : ''}">
					{#each data.activeSeasons as season (season.slug)}
						<SeasonPromo slug={season.slug} year={season.year} />
					{/each}
				</div>
			{/if}

			<!-- Search + Sort -->
			<div class="mb-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
				<div class="relative w-full max-w-lg">
					<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						type="text"
						placeholder={$t('explore.searchPlaceholder')}
						class="pl-10"
						value={searchQuery}
						oninput={(event) => {
							searchQuery = event.currentTarget.value;
							onSearchInput();
						}}
						aria-label={$t('common.searchQuizzes')}
					/>
				</div>
				<select
					class="h-9 rounded-md border border-input bg-background px-3 text-sm"
					value={sort}
					onchange={handleSortChange}
					aria-label={$t('explore.sort.label')}
				>
					<option value="latest">{$t('explore.sort.latest')}</option>
					<option value="top_rated">{$t('explore.sort.topRated')}</option>
				</select>
			</div>

			<!-- Kind: all quizzes, music quizzes or Frågesport -->
			<div class="mb-6 flex justify-center gap-2" role="group" aria-label={$t('trivia.explore.filterLabel')}>
				{#each [{ value: null, label: 'trivia.explore.all' }, { value: 'Music' as QuizKind, label: 'trivia.explore.onlyMusic' }, { value: 'Trivia' as QuizKind, label: 'trivia.explore.onlyTrivia' }] as option (option.label)}
					<Button
						variant={kind === option.value ? 'default' : 'outline'}
						size="sm"
						aria-pressed={kind === option.value}
						onclick={() => setKind(option.value)}
					>
						{$t(option.label)}
					</Button>
				{/each}
			</div>

			<!-- Results count -->
			{#if !isLoading && !loadError && quizzes.length > 0}
				<p class="mb-6 text-center text-sm text-muted-foreground">
					{searchQuery
						? $t('explore.quizzesFound', { values: { count: totalCount } })
						: $t('explore.quizzesAvailable', { values: { count: totalCount } })}
				</p>
			{/if}

			{#if isLoading}
				<div class="flex items-center justify-center py-16">
					<Loader2 class="h-8 w-8 animate-spin text-muted-foreground" />
					<span class="ml-2 text-muted-foreground">{$t('explore.loading')}</span>
				</div>
			{:else if loadError !== null}
				<ErrorState title={$t('explore.loadError')} onRetry={() => loadQuizzes(firstPage)} />

			{:else if quizzes.length === 0}
				<div class="py-16 text-center">
					<p class="text-muted-foreground">
						{searchQuery ? $t('explore.noResults') : $t('explore.empty')}
					</p>
				</div>
			{:else}
				<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{#each quizzes as quiz (quiz.id)}
						<PublicQuizCard
							{quiz}
							favorited={favoritedIds.has(quiz.id)}
							onToggleFavorite={() => toggleFavorite(quiz)}
							favoriteDisabled={togglingFavoriteId === quiz.id}
						/>
					{/each}
				</div>

				<!-- Real ?page=N links so pagination also works without JS and is crawlable; with JS,
					"load more" appends in place instead of navigating. -->
				<div class="mt-10 flex flex-col items-center gap-4">
					{#if hasMore}
						<Button
							variant="outline"
							size="lg"
							href={exploreHref(currentPage + 1)}
							onclick={loadMore}
							aria-disabled={isLoadingMore}
						>
							{#if isLoadingMore}
								<Loader2 class="mr-2 h-4 w-4 animate-spin" />
							{/if}
							{$t('explore.loadMore')}
						</Button>
					{/if}
					<PageNav
						page={currentPage}
						totalPages={Math.ceil(totalCount / PAGE_SIZE)}
						href={exploreHref}
						label={$t('explore.pagination')}
					/>
				</div>
			{/if}
		</div>
	</main>

	<Footer />
</div>
