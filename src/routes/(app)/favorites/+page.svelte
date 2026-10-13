<script lang="ts">
	import Tip from '$lib/components/app/Tip.svelte';
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { goto } from '$app/navigation';
	import { getMyFavorites, unfavoriteQuiz } from '$lib/api/favorites';
	import { remixQuiz } from '$lib/api/quizzes';
	import type { PublicQuizSummary } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Bookmark, Calendar, Music, Play, Loader2, GitFork } from '@lucide/svelte';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { toast } from 'svelte-sonner';
	import StarRating from '$lib/components/app/StarRating.svelte';

	let quizzes = $state<PublicQuizSummary[]>([]);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);
	let currentPage = $state(1);
	let hasMore = $state(false);
	let totalCount = $state(0);
	let isLoadingMore = $state(false);
	let removingId = $state<string | null>(null);
	let remixingId = $state<string | null>(null);

	const PAGE_SIZE = 12;

	async function load(page = 1, append = false) {
		if (page === 1) isLoading = true;
		else isLoadingMore = true;
		loadError = null;

		const result = await getMyFavorites({ page, pageSize: PAGE_SIZE });
		if (result.success) {
			quizzes = append ? [...quizzes, ...result.data.items] : result.data.items;
			currentPage = result.data.page;
			hasMore = result.data.hasNextPage;
			totalCount = result.data.totalCount;
		} else {
			loadError = translateError(result.error);
		}

		isLoading = false;
		isLoadingMore = false;
	}

	async function remove(quiz: PublicQuizSummary) {
		if (removingId) return;
		removingId = quiz.id;
		const result = await unfavoriteQuiz(quiz.id);
		if (result.success) {
			quizzes = quizzes.filter((q) => q.id !== quiz.id);
			totalCount = Math.max(0, totalCount - 1);
		} else {
			toast.error(translateError(result.error));
		}
		removingId = null;
	}

	async function remix(quiz: PublicQuizSummary) {
		if (remixingId) return;
		remixingId = quiz.id;
		const result = await remixQuiz(quiz.id);
		if (result.success) {
			toast.success($t('remix.success'));
			goto(`/quizzes/${result.data.id}`);
		} else {
			toast.error(translateError(result.error));
			remixingId = null;
		}
	}

	onMount(() => {
		load();
	});
</script>

<svelte:head>
	<title>{$t('favorites.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-6">
		<h1 class="text-3xl font-bold tracking-tight">{$t('favorites.title')}</h1>
		<p class="text-muted-foreground">{$t('favorites.description')}</p>
	</div>

	{#if isLoading}
		<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each Array(6) as _}
				<Skeleton class="h-64 w-full" />
			{/each}
		</div>
	{:else if loadError}
		<div class="py-16 text-center">
			<p class="text-destructive">{loadError}</p>
			<Button variant="outline" class="mt-4" onclick={() => load()}>{$t('common.tryAgain')}</Button>
		</div>
	{:else if quizzes.length === 0}
		<Card.Root class="py-16">
			<Card.Content class="flex flex-col items-center text-center">
				<Bookmark class="h-12 w-12 text-muted-foreground/40 mb-4" />
				<h2 class="text-xl font-semibold mb-2">{$t('favorites.empty.title')}</h2>
				<p class="text-muted-foreground max-w-md mb-4">{$t('favorites.empty.description')}</p>
				<Button href="/explore">{$t('favorites.empty.cta')}</Button>
			</Card.Content>
		</Card.Root>
	{:else}
		<p class="mb-4 text-sm text-muted-foreground">
			{$t('favorites.count', { values: { count: totalCount } })}
		</p>
		<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each quizzes as quiz (quiz.id)}
				<Card.Root class="flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
					<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
						{#if quiz.coverImageThumbUrl}
							<img
								src={quiz.coverImageThumbUrl}
								alt={quiz.title}
								class="h-full w-full object-cover"
								loading="lazy"
							/>
						{:else}
							<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
								<Music class="h-10 w-10 text-muted-foreground/50" />
							</div>
						{/if}
					</div>
					<Card.Header>
						<Card.Title class="line-clamp-1">{quiz.title}</Card.Title>
						<Card.Description class="line-clamp-2">{quiz.description}</Card.Description>
						{#if quiz.ratingCount && quiz.ratingCount > 0}
							<div class="pt-1">
								<StarRating
									value={quiz.ratingAverage ?? null}
									count={quiz.ratingCount}
									size="sm"
								/>
							</div>
						{/if}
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
						<div class="mt-3 flex items-center justify-between">
							<p class="text-xs text-muted-foreground">
								{#if quiz.creatorUsername}
									{$t('explore.byPrefix')}
									<a class="underline hover:text-foreground" href="/u/{quiz.creatorUsername}">{quiz.creatorName}</a>
								{:else}
									{$t('explore.by', { values: { creator: quiz.creatorName } })}
								{/if}
							</p>
							<Badge variant="outline" class="gap-1 text-xs">
								<Calendar class="h-3 w-3" />
								{formatRelativeTime(quiz.createdAt, $locale ?? 'en')}
							</Badge>
						</div>
					</Card.Content>
					<Card.Footer class="flex gap-2">
						<Button href="/quiz/{quiz.id}" class="flex-1">
							<Play class="mr-2 h-4 w-4" />
							{$t('explore.playNow')}
						</Button>
						<Tip content={$t('remix.buttonLong')}>
							<Button
								variant="outline"
								size="icon"
								onclick={() => remix(quiz)}
								disabled={remixingId === quiz.id}
								aria-label={$t('remix.buttonLong')}
							>
								{#if remixingId === quiz.id}
									<Loader2 class="h-4 w-4 animate-spin motion-reduce:animate-none" />
								{:else}
									<GitFork class="h-4 w-4" />
								{/if}
							</Button>
						</Tip>
						<Button
							variant="outline"
							size="icon"
							onclick={() => remove(quiz)}
							disabled={removingId === quiz.id}
							aria-label={$t('favorites.remove')}
						>
							<Bookmark class="h-4 w-4 fill-current" />
						</Button>
					</Card.Footer>
				</Card.Root>
			{/each}
		</div>

		{#if hasMore}
			<div class="mt-10 flex justify-center">
				<Button variant="outline" size="lg" onclick={() => load(currentPage + 1, true)} disabled={isLoadingMore}>
					{#if isLoadingMore}
						<Loader2 class="mr-2 h-4 w-4 animate-spin" />
					{/if}
					{$t('explore.loadMore')}
				</Button>
			</div>
		{/if}
	{/if}
</div>
