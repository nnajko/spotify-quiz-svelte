<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { trackSearch } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Search, Play, Loader2, Calendar, Music } from '@lucide/svelte';
	import { translateError } from '$lib/utils/translate-error';
	import { getPublicQuizzes } from '$lib/api/quizzes';
	import { getTags } from '$lib/api/tags';
	import { getMyFavoriteIds, favoriteQuiz, unfavoriteQuiz } from '$lib/api/favorites';
	import { auth } from '$lib/stores/auth.svelte';
	import { toast } from 'svelte-sonner';
	import FavoriteButton from '$lib/components/app/FavoriteButton.svelte';
	import type { PublicQuizSummary, Tag, PublicQuizSort } from '$lib/types/api';
	import StarRating from '$lib/components/app/StarRating.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { SEO } from '$lib/components/seo';

	let quizzes = $state<PublicQuizSummary[]>([]);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);
	let searchQuery = $state('');
	let currentPage = $state(1);
	let hasMore = $state(false);
	let totalCount = $state(0);
	let isLoadingMore = $state(false);

	let availableTags = $state<Tag[]>([]);
	let activeTagIds = $state<Set<string>>(new Set());
	let sort = $state<PublicQuizSort>('latest');
	let favoritedIds = $state<Set<string>>(new Set());
	let togglingFavoriteId = $state<string | null>(null);
	let showAllTags = $state(false);
	const MOBILE_TAG_LIMIT = 8;

	const PAGE_SIZE = 12;

	function syncFiltersToUrl() {
		const url = new URL(page.url);
		if (activeTagIds.size > 0) {
			url.searchParams.set('tags', Array.from(activeTagIds).join(','));
		} else {
			url.searchParams.delete('tags');
		}
		if (sort !== 'latest') {
			url.searchParams.set('sort', sort);
		} else {
			url.searchParams.delete('sort');
		}
		goto(url.pathname + url.search, { replaceState: true, keepFocus: true, noScroll: true });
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
		currentPage = 1;
		loadQuizzes(1, false);
	}

	function clearTags() {
		activeTagIds = new Set();
		syncFiltersToUrl();
		currentPage = 1;
		loadQuizzes(1, false);
	}

	async function loadQuizzes(page = 1, append = false) {
		if (page === 1) {
			isLoading = true;
		} else {
			isLoadingMore = true;
		}
		loadError = null;

		const result = await getPublicQuizzes({
			page,
			pageSize: PAGE_SIZE,
			search: searchQuery || undefined,
			tagIds: activeTagIds.size > 0 ? Array.from(activeTagIds) : undefined,
			sort
		});

		if (result.success) {
			if (append) {
				quizzes = [...quizzes, ...result.data.items];
			} else {
				quizzes = result.data.items;
			}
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
		currentPage = 1;
		loadQuizzes(1, false);
		if (searchQuery.trim()) {
			trackSearch(searchQuery.trim());
		}
	}

	function loadMore() {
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
		currentPage = 1;
		loadQuizzes(1, false);
	}

	onMount(async () => {
		// Restore tag filter and sort from query string for shareability.
		const tagsParam = page.url.searchParams.get('tags');
		if (tagsParam) {
			activeTagIds = new Set(tagsParam.split(',').filter(Boolean));
		}
		const sortParam = page.url.searchParams.get('sort');
		if (sortParam === 'top_rated') {
			sort = 'top_rated';
		}

		const tagsResult = await getTags();
		if (tagsResult.success) {
			availableTags = tagsResult.data;
		}

		// Bulk-fetch the user's favorite IDs so cards render the bookmark icon in the right state.
		if (auth.user) {
			const favIds = await getMyFavoriteIds();
			if (favIds.success) {
				favoritedIds = new Set(favIds.data);
			}
		}

		loadQuizzes();
	});
</script>

<SEO
	title={$t('explore.pageTitle')}
	description={$t('seo.explore.description')}
	url="/explore"
/>

<!-- Filtered/sorted/searched variants share content with the canonical /explore. The
	canonical link already points there, but explicitly noindex'ing parameter URLs makes
	Google's signal unambiguous. `follow` so quiz-card links are still discovered. -->
<svelte:head>
	{#if searchQuery || activeTagIds.size > 0 || sort !== 'latest'}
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
						bind:value={searchQuery}
						oninput={onSearchInput}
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
			{:else if loadError}
				<div class="py-16 text-center">
					<p class="text-destructive">{$t('explore.loadError')}</p>
					<Button variant="outline" class="mt-4" onclick={() => loadQuizzes()}>
						{$t('common.tryAgain')}
					</Button>
				</div>
			{:else if quizzes.length === 0}
				<div class="py-16 text-center">
					<p class="text-muted-foreground">
						{searchQuery ? $t('explore.noResults') : $t('explore.empty')}
					</p>
				</div>
			{:else}
				<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{#each quizzes as quiz (quiz.id)}
						<Card.Root class="flex flex-col transition-shadow hover:shadow-lg overflow-hidden">
							<!-- Cover Image -->
							<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
								{#if quiz.coverImageThumbUrl}
									<img
										src={quiz.coverImageThumbUrl}
										alt={quiz.title}
										class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
										loading="lazy"
									/>
									{#if quiz.coverImageAuthor && quiz.coverImageAuthorUrl}
										<div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-1.5">
											<p class="text-[10px] text-white/80">
												{$t('common.photoBy')}
												<a
													href="{quiz.coverImageAuthorUrl}?utm_source=quizlas&utm_medium=referral"
													target="_blank"
													rel="noopener noreferrer"
													class="underline hover:text-white"
												>
													{quiz.coverImageAuthor}
												</a>
												{$t('common.onUnsplash')}
											</p>
										</div>
									{/if}
								{:else}
									<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
										<Music class="h-10 w-10 text-muted-foreground/50" />
									</div>
								{/if}
							</div>
							<Card.Header>
								<Card.Title class="line-clamp-1">{quiz.title}</Card.Title>
								<Card.Description class="line-clamp-2">{quiz.description}</Card.Description>
								<div class="flex flex-wrap items-center gap-2 pt-1">
									{#if quiz.ratingCount && quiz.ratingCount > 0}
										<StarRating
											value={quiz.ratingAverage ?? null}
											count={quiz.ratingCount}
											size="sm"
										/>
									{/if}
									<FavoriteButton
										favorited={favoritedIds.has(quiz.id)}
										count={quiz.favoriteCount ?? 0}
										onToggle={() => toggleFavorite(quiz)}
										disabled={togglingFavoriteId === quiz.id}
										size="sm"
									/>
								</div>
							</Card.Header>
							<Card.Content class="flex-1">
								<div class="flex flex-wrap gap-2 text-sm text-muted-foreground">
									<span>{$t('explore.sections', { values: { count: quiz.sectionCount } })}</span>
									<span>-</span>
									<span>{$t('explore.questions', { values: { count: quiz.questionCount } })}</span>
								</div>
								{#if quiz.tags && quiz.tags.length > 0}
									<div class="mt-2 flex flex-wrap gap-1">
										{#each quiz.tags as tag (tag.id)}
											<Badge variant="secondary" class="text-[10px]">{tag.name}</Badge>
										{/each}
									</div>
								{/if}
								<div class="flex items-center justify-between mt-3">
									<p class="text-xs text-muted-foreground">
										{#if quiz.creatorUsername}
											{$t('explore.byPrefix')}
											<a class="underline hover:text-foreground" href="/u/{quiz.creatorUsername}">{quiz.creatorName}</a>
										{:else}
											{$t('explore.by', { values: { creator: quiz.creatorName } })}
										{/if}
									</p>
									<Badge variant="outline" class="text-xs gap-1">
										<Calendar class="h-3 w-3" />
										{formatRelativeTime(quiz.createdAt, $locale ?? 'en')}
									</Badge>
								</div>
							</Card.Content>
							<Card.Footer>
								<Button href="/quiz/{quiz.id}" class="w-full">
									<Play class="mr-2 h-4 w-4" />
									{$t('explore.playNow')}
								</Button>
							</Card.Footer>
						</Card.Root>
					{/each}
				</div>

				{#if hasMore}
					<div class="mt-10 flex justify-center">
						<Button variant="outline" size="lg" onclick={loadMore} disabled={isLoadingMore}>
							{#if isLoadingMore}
								<Loader2 class="mr-2 h-4 w-4 animate-spin" />
							{/if}
							{$t('explore.loadMore')}
						</Button>
					</div>
				{/if}
			{/if}
		</div>
	</main>

	<Footer />
</div>
