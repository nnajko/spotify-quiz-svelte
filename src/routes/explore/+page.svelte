<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { trackSearch } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Search, Loader2, Layers } from '@lucide/svelte';
	import { translateError } from '$lib/utils/translate-error';
	import ErrorState from '$lib/components/app/ErrorState.svelte';
	import PublicQuizCard from '$lib/components/app/PublicQuizCard.svelte';
	import { getPublicQuizzes } from '$lib/api/quizzes';
	import { getMyFavoriteIds, favoriteQuiz, unfavoriteQuiz } from '$lib/api/favorites';
	import { collectionTitle } from '$lib/api/collections';
	import { auth } from '$lib/stores/auth.svelte';
	import { toast } from 'svelte-sonner';
	import type { PublicQuizSummary, PublicQuizSort } from '$lib/types/api';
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
	let activeTagIds = $derived<Set<string>>(new Set(data.tagIds));
	let sort = $derived<PublicQuizSort>(data.sort);
	let isLoading = $state(false);
	let isLoadingMore = $state(false);
	let favoritedIds = $state<Set<string>>(new Set());
	let togglingFavoriteId = $state<string | null>(null);
	let showAllTags = $state(false);
	const MOBILE_TAG_LIMIT = 8;

	const PAGE_SIZE = 12;

	const availableTags = $derived(data.tags);
	const collections = $derived(data.collections);
	const isFiltered = $derived(searchQuery.trim() !== '' || activeTagIds.size > 0 || sort !== 'latest');

	/** Builds an /explore URL for the current filters, optionally at a given page. */
	function exploreHref(pageNumber?: number): string {
		const params = new URLSearchParams();
		if (searchQuery.trim()) params.set('q', searchQuery.trim());
		if (activeTagIds.size > 0) params.set('tags', Array.from(activeTagIds).join(','));
		if (sort !== 'latest') params.set('sort', sort);
		if (pageNumber && pageNumber > 1) params.set('page', String(pageNumber));
		const query = params.toString();
		return query ? `/explore?${query}` : '/explore';
	}

	// Shallow URL update: keeps filters shareable without re-running the server load.
	function syncFiltersToUrl() {
		replaceState(exploreHref(), page.state);
	}

	function toggleTag(id: string) {
		const next = new Set(activeTagIds);
		if (next.has(id)) {
			next.delete(id);
		} else {
			next.add(id);
		}
		activeTagIds = next;
		syncFiltersToUrl();
		loadQuizzes(1, false);
	}

	function clearTags() {
		activeTagIds = new Set();
		syncFiltersToUrl();
		loadQuizzes(1, false);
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
			tagIds: activeTagIds.size > 0 ? Array.from(activeTagIds) : undefined,
			sort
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
		? `${$t('explore.title')} – ${$t('collections.pageNumber', { values: { page: firstPage } })}`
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
					{$t('explore.title')}
				</h1>
				<p class="mt-2 text-lg text-muted-foreground">
					{$t('explore.description')}
				</p>
			</div>

			<!-- Search + Sort -->
			<div class="mb-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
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

			<!-- Themed collections: crawlable links to their own server-rendered pages. -->
			{#if collections.length > 0}
				<nav aria-labelledby="explore-collections" class="mb-6">
					<h2 id="explore-collections" class="mb-3 flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground">
						<Layers class="h-4 w-4" />
						{$t('collections.exploreHeading')}
					</h2>
					<ul class="flex flex-wrap justify-center gap-2">
						{#each collections as collection (collection.tagId)}
							<li>
								<a
									href="/explore/{collection.slug}"
									class="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-primary/10"
								>
									{collectionTitle(collection, $locale)}
									<span class="text-xs text-muted-foreground">{collection.quizCount}</span>
								</a>
							</li>
						{/each}
					</ul>
				</nav>
			{/if}

			<!-- Tag filter chips. On mobile, collapse to MOBILE_TAG_LIMIT chips with a "+N more"
				toggle so the long admin-curated list doesn't push quizzes off-screen. Active
				tags always render so the user can see/clear their current filter. -->
			{#if availableTags.length > 0}
				{@const orderedTags = [
					...availableTags.filter((t) => activeTagIds.has(t.id)),
					...availableTags.filter((t) => !activeTagIds.has(t.id))
				]}
				{@const overflowCount = Math.max(0, orderedTags.length - MOBILE_TAG_LIMIT)}
				<div class="mb-8 flex flex-wrap items-center justify-center gap-2">
					{#each orderedTags as tag, i (tag.id)}
						{@const active = activeTagIds.has(tag.id)}
						{@const hideOnMobile = !showAllTags && i >= MOBILE_TAG_LIMIT}
						<button
							type="button"
							onclick={() => toggleTag(tag.id)}
							class="{hideOnMobile
								? 'hidden md:inline-block'
								: ''} rounded-full border px-3 py-1 text-xs transition-colors {active
								? 'border-primary bg-primary text-primary-foreground'
								: 'border-input bg-card hover:bg-muted'}"
						>
							{tag.name}
						</button>
					{/each}
					{#if overflowCount > 0}
						<button
							type="button"
							onclick={() => (showAllTags = !showAllTags)}
							class="rounded-full border border-dashed border-input bg-card px-3 py-1 text-xs text-muted-foreground hover:bg-muted md:hidden"
						>
							{showAllTags
								? $t('explore.tags.showLess')
								: $t('explore.tags.showMore', { values: { count: overflowCount } })}
						</button>
					{/if}
					{#if activeTagIds.size > 0}
						<button
							type="button"
							onclick={clearTags}
							class="rounded-full border border-input bg-card px-3 py-1 text-xs hover:bg-muted"
						>
							{$t('explore.tags.clear')}
						</button>
					{/if}
				</div>
			{/if}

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

				<!-- Real links so pagination also works without JS and is crawlable; with JS, "load
					more" appends in place instead of navigating. -->
				{#if hasMore || firstPage > 1}
					<nav aria-label={$t('collections.pagination')} class="mt-10 flex flex-wrap items-center justify-center gap-3">
						{#if firstPage > 1}
							<Button variant="ghost" href={exploreHref(firstPage - 1)}>
								{$t('collections.previousPage')}
							</Button>
						{/if}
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
					</nav>
				{/if}
			{/if}
		</div>
	</main>

	<Footer />
</div>
