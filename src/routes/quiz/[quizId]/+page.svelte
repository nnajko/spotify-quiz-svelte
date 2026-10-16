<script lang="ts">
	import { heroCover } from '$lib/utils/cover-image';
	import { estimateGuestMinutes, estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getPublicQuiz, remixQuiz } from '$lib/api/quizzes';
	import { getQuizRating, rateQuiz } from '$lib/api/ratings';
	import { getQuizFavorite, favoriteQuiz, unfavoriteQuiz } from '$lib/api/favorites';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { loginUrl } from '$lib/utils/redirect';
	import { toQuizOverview, type QuizOverview } from '$lib/utils/quiz-overview';
	import { toast } from 'svelte-sonner';
	import type { QuizRating, QuizFavorite } from '$lib/types/api';
	import StarRating from '$lib/components/app/StarRating.svelte';
	import FavoriteButton from '$lib/components/app/FavoriteButton.svelte';
	import ErrorState, { errorKindFromCode, type ErrorKind } from '$lib/components/app/ErrorState.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Separator } from '$lib/components/ui/separator';
	import { fly } from 'svelte/transition';
	import { Music, Tv, GitFork, Play, Printer } from '@lucide/svelte';
	import { SEO, JsonLd } from '$lib/components/seo';
	import Leaderboard from '$lib/components/app/Leaderboard.svelte';
	import ReportDialog from '$lib/components/app/ReportDialog.svelte';
	import type { PageProps } from './$types';

	const SITE_URL = 'https://www.quizlas.se';

	let { data }: PageProps = $props();

	// Approved quizzes arrive server-rendered. Anything else (an owner's draft, or the API
	// being unreachable during SSR) is fetched client-side with the user's token.
	let clientQuiz = $state<QuizOverview | null>(null);
	let isLoading = $state(false);
	let errorKind = $state<ErrorKind | null>(null);
	let errorMessage = $state<string | null>(null);

	const quiz = $derived(data.quiz ?? clientQuiz);
	const isServerRendered = $derived(!!data.quiz);

	let rating = $state<QuizRating | null>(null);
	let isSavingRating = $state(false);
	let favorite = $state<QuizFavorite | null>(null);
	let isTogglingFavorite = $state(false);
	let isRemixing = $state(false);

	const canRate = $derived(!!auth.user && !!quiz && quiz.ownerId !== auth.user.id);
	const totalQuestions = $derived(quiz?.sections.reduce((sum, s) => sum + s.questionCount, 0) ?? 0);
	const lengthSummary = $derived(
		totalQuestions > 0
			? `${$t(quiz?.kind === 'Trivia' ? 'mc.questionCount' : 'ux.quizPage.songs', { values: { count: totalQuestions } })} · ${$t('quizLength.playTime', {
					values: { solo: estimateSoloMinutes(totalQuestions), guests: estimateGuestMinutes(totalQuestions) }
				})}`
			: ''
	);
	const playHref = $derived(quiz ? `/play/${quiz.id}?start=1` : '#');
	const hostHref = $derived(quiz ? `/host/${quiz.id}` : '#');

	// The phone bar only repeats the main buttons once they've scrolled out of view.
	let primaryActions = $state<HTMLElement | null>(null);
	let primaryActionsVisible = $state(true);
	$effect(() => {
		if (!primaryActions || typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(([entry]) => {
			primaryActionsVisible = entry.isIntersecting;
		});
		observer.observe(primaryActions);
		return () => observer.disconnect();
	});

	const ogImageUrl = $derived(
		quiz
			? `${SITE_URL}/og?title=${encodeURIComponent(quiz.title)}&description=${encodeURIComponent(quiz.description || '')}&type=quiz${quiz.coverImageUrl ? `&image=${encodeURIComponent(quiz.coverImageUrl)}` : ''}`
			: `${SITE_URL}/og-image.jpg`
	);

	const seoDescription = $derived.by(() => {
		const own = quiz?.description?.trim();
		if (!own) return $t('seo.quiz.defaultDescription');
		// Name both ways to play (solo and quiz night) when the quiz's own description leaves room.
		const withIntent = `${/[.!?…]$/u.test(own) ? own : `${own}.`} ${$t('seo.quiz.intentSuffix')}`;
		if (withIntent.length <= 155) return withIntent;
		return own.length > 155 ? `${own.slice(0, 154).trimEnd()}…` : own;
	});

	// Quiz structured data. aggregateRating only with ≥3 votes, matching the UI rule, so
	// Google's validator doesn't reject zero ratings.
	const quizSchema = $derived.by(() => {
		if (!quiz || quiz.publicationStatus !== 'Approved') return null;
		const url = `${SITE_URL}/quiz/${quiz.id}`;
		const schema: Record<string, unknown> = {
			'@type': 'Quiz',
			name: quiz.title,
			description: quiz.description,
			url,
			inLanguage: 'sv',
			isAccessibleForFree: true,
			numberOfQuestions: totalQuestions,
			educationalLevel: 'beginner',
			about: { '@type': 'Thing', name: 'Musik' }
		};
		if (quiz.coverImageUrl) schema.image = quiz.coverImageUrl;
		if (quiz.createdAt) schema.dateCreated = quiz.createdAt;
		if (quiz.updatedAt) schema.dateModified = quiz.updatedAt;
		if (quiz.isByQuizlas) {
			schema.author = { '@type': 'Organization', name: 'Quizlas', url: SITE_URL };
		} else if (quiz.ownerUsername && quiz.ownerDisplayName) {
			schema.author = {
				'@type': 'Person',
				name: quiz.ownerDisplayName,
				url: `${SITE_URL}/u/${encodeURIComponent(quiz.ownerUsername)}`
			};
		}
		if (rating && rating.average !== null && rating.count >= 3) {
			schema.aggregateRating = {
				'@type': 'AggregateRating',
				ratingValue: rating.average.toFixed(2),
				ratingCount: rating.count,
				bestRating: 5,
				worstRating: 1
			};
		}
		return schema;
	});

	const breadcrumbSchema = $derived.by(() => {
		if (!quiz || quiz.publicationStatus !== 'Approved') return null;
		return {
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: $t('ux.quizPage.breadcrumbHome'), item: SITE_URL },
				{ '@type': 'ListItem', position: 2, name: $t('ux.quizPage.breadcrumbExplore'), item: `${SITE_URL}/explore` },
				{ '@type': 'ListItem', position: 3, name: quiz.title, item: `${SITE_URL}/quiz/${quiz.id}` }
			]
		};
	});

	onMount(() => {
		if (data.quiz) {
			loadSocial(data.quiz.id);
		} else {
			loadClientSide();
		}
	});

	function loadSocial(id: string) {
		// Anonymous users get counts only; logged-in users also see their own selections.
		getQuizRating(id).then((r) => {
			if (r.success) rating = r.data;
		});
		getQuizFavorite(id).then((r) => {
			if (r.success) favorite = r.data;
		});
	}

	async function loadClientSide() {
		isLoading = true;
		errorKind = null;
		errorMessage = null;

		const result = await getPublicQuiz(data.quizId);
		if (result.success) {
			clientQuiz = toQuizOverview(result.data);
			loadSocial(result.data.id);
		} else {
			errorKind = data.state === 'not-found' ? 'not-found' : errorKindFromCode(result.error.code);
			errorMessage = errorKind === 'generic' ? translateError(result.error) : null;
		}
		isLoading = false;
	}

	async function handleToggleFavorite() {
		if (!quiz || isTogglingFavorite) return;
		if (!auth.user) {
			toast.info($t('favorites.loginPrompt'));
			return;
		}
		isTogglingFavorite = true;
		const result = favorite?.favorited ? await unfavoriteQuiz(quiz.id) : await favoriteQuiz(quiz.id);
		if (result.success) {
			favorite = result.data;
		} else {
			toast.error(translateError(result.error));
		}
		isTogglingFavorite = false;
	}

	async function handleRateQuiz(stars: number) {
		if (!quiz || isSavingRating) return;
		isSavingRating = true;
		const result = await rateQuiz(quiz.id, stars);
		if (result.success) {
			rating = result.data;
		} else {
			toast.error(translateError(result.error));
		}
		isSavingRating = false;
	}

	async function handleRemix() {
		if (!quiz || isRemixing) return;
		if (!auth.user) {
			toast.info($t('remix.loginRequired'));
			goto(loginUrl(`/quiz/${quiz.id}`));
			return;
		}
		isRemixing = true;
		const result = await remixQuiz(quiz.id);
		if (result.success) {
			toast.success($t('remix.success'));
			goto(`/quizzes/${result.data.id}`);
		} else {
			toast.error(translateError(result.error));
			isRemixing = false;
		}
	}
</script>

{#if quiz}
	<SEO
		title={$t('ux.quizPage.seoTitle', { values: { title: quiz.title } })}
		description={seoDescription}
		url={`/quiz/${quiz.id}`}
		image={ogImageUrl}
		noindex={!isServerRendered || quiz.publicationStatus !== 'Approved'}
	/>
	{#if quizSchema}
		<JsonLd schema={quizSchema} />
	{/if}
	{#if breadcrumbSchema}
		<JsonLd schema={breadcrumbSchema} />
	{/if}
{:else}
	<SEO
		title={errorKind === 'not-found' || data.state === 'not-found' ? $t('quiz.notFound.title') : $t('quiz.pageTitleLoading')}
		description={$t('seo.quiz.defaultDescription')}
		url={`/quiz/${data.quizId}`}
		noindex
	/>
{/if}

<div class="min-h-screen bg-background">
	<header class="border-b">
		<div class="container flex h-14 items-center">
			<a href="/" class="flex items-center gap-2">
				<div class="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
					<Music class="h-4 w-4 text-primary-foreground" aria-hidden="true" />
				</div>
				<span class="font-bold">{$t('common.brand')}</span>
			</a>
		</div>
	</header>

	<main id="main-content" class="container py-8 pb-28 md:pb-8">
		{#if isLoading || (!quiz && !errorKind)}
			<Card.Root class="mx-auto max-w-2xl">
				<Card.Header class="text-center">
					<Skeleton class="mx-auto mb-4 h-16 w-16 rounded-full" />
					<Skeleton class="mx-auto mb-2 h-8 w-3/4" />
					<Skeleton class="mx-auto h-4 w-full" />
				</Card.Header>
				<Card.Content>
					<Skeleton class="h-32 w-full" />
				</Card.Content>
			</Card.Root>
		{:else if errorKind}
			<ErrorState
				kind={errorKind}
				title={errorKind === 'not-found' ? $t('quiz.notFound.title') : undefined}
				message={errorKind === 'not-found' ? $t('ux.quizPage.notFoundMessage') : errorMessage}
				onRetry={loadClientSide}
				backHref="/explore"
				backLabel={$t('ux.quizPage.exploreOthers')}
			/>
		{:else if quiz}
			<Card.Root class="mx-auto max-w-2xl overflow-hidden">
				{#if quiz.coverImageUrl}
					<div class="relative aspect-[21/9] w-full overflow-hidden bg-muted">
						<img
							{...heroCover(quiz.coverImageUrl)}
							alt=""
							width="1080"
							height="463"
							fetchpriority="high"
							class="h-full w-full object-cover"
						/>
						{#if quiz.coverImageAuthor && quiz.coverImageAuthorUrl}
							<div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-4 py-2">
								<p class="text-xs text-white/80">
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
					</div>
				{/if}
				<Card.Header class="text-center">
					{#if !quiz.coverImageUrl}
						<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/20">
							<Music class="h-8 w-8 text-primary" aria-hidden="true" />
						</div>
					{/if}
					<h1 class="text-2xl font-semibold leading-tight tracking-tight">{quiz.title}</h1>
					{#if quiz.description}
						<Card.Description class="text-base">{quiz.description}</Card.Description>
					{/if}
					{#if quiz.isByQuizlas}
						<p class="text-sm text-muted-foreground">
							{$t('ux.quizPage.createdBy')}
							<span class="font-medium text-foreground">{$t('common.brand')}</span>
						</p>
					{:else if quiz.ownerUsername && quiz.ownerDisplayName}
						<p class="text-sm text-muted-foreground">
							{$t('ux.quizPage.createdBy')}
							<a href={`/u/${encodeURIComponent(quiz.ownerUsername)}`} class="font-medium text-primary hover:underline">
								{quiz.ownerDisplayName}
							</a>
						</p>
					{/if}
					{#if quiz.originalQuizId && quiz.originalQuizTitle}
						<p class="text-sm text-muted-foreground">
							{$t('remix.remixOf')}
							<a href={`/quiz/${quiz.originalQuizId}`} class="font-medium text-primary hover:underline">
								{quiz.originalQuizTitle}
							</a>
						</p>
					{/if}

					<p class="text-sm text-muted-foreground">{lengthSummary}</p>

					<!-- The one place to choose how to play -->
					<div bind:this={primaryActions} class="grid gap-3 pt-4 sm:grid-cols-2">
						<div class="flex flex-col gap-1">
							<Button href={playHref} size="lg" class="h-12 gap-2 text-base">
								<Play class="h-5 w-5" aria-hidden="true" />
								{$t('ux.quizPage.playSolo')}
							</Button>
							<p class="text-xs text-muted-foreground">{$t('ux.quizPage.playSoloHint')}</p>
						</div>
						<div class="flex flex-col gap-1">
							<Button href={hostHref} size="lg" variant="outline" class="h-12 gap-2 text-base">
								<Tv class="h-5 w-5" aria-hidden="true" />
								{$t('ux.quizPage.host')}
							</Button>
							<p class="text-xs text-muted-foreground">{$t('ux.quizPage.hostHint')}</p>
						</div>
					</div>

					<div class="flex flex-wrap items-center justify-center gap-3 pt-3">
						{#if rating}
							<StarRating
								value={canRate ? rating.myStars : rating.average}
								count={rating.count}
								onSelect={canRate ? handleRateQuiz : undefined}
								disabled={isSavingRating}
								size="md"
							/>
						{/if}
						{#if favorite}
							<FavoriteButton
								favorited={favorite.favorited}
								count={favorite.count}
								onToggle={handleToggleFavorite}
								disabled={isTogglingFavorite}
							/>
						{/if}
					</div>
					{#if canRate && rating}
						<p class="pt-1 text-center text-xs text-muted-foreground">
							{rating.myStars
								? $t('rating.youRatedX', { values: { stars: rating.myStars } })
								: $t('rating.rateThis')}
						</p>
					{/if}
				</Card.Header>
				<Card.Content>
					<!-- Secondary actions stay small so the two main choices stand out -->
					<div class="flex flex-wrap items-center justify-center gap-1">
						{#if quiz.publicationStatus === 'Approved'}
							<Button
								variant="ghost"
								size="sm"
								onclick={handleRemix}
								disabled={isRemixing}
								class="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
							>
								<GitFork class="h-3.5 w-3.5" aria-hidden="true" />
								{isRemixing ? $t('remix.remixing') : $t('remix.buttonLong')}
							</Button>
						{/if}
						<Button
							href="/quizzes/{quiz.id}/print"
							variant="ghost"
							size="sm"
							class="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
						>
							<Printer class="h-3.5 w-3.5" aria-hidden="true" />
							{$t('ux.quizPage.print')}
						</Button>
						<ReportDialog quizId={quiz.id} />
					</div>

					{#if quiz.sections.length > 1}
						<Separator class="my-6" />

						<div class="space-y-3">
							<h2 class="font-semibold">{$t('play.intro.sections')}</h2>
							{#each quiz.sections as section, i (section.id)}
								<div class="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
									<div class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-sm font-medium">
										{i + 1}
									</div>
									<div>
										<p class="font-medium">{section.title}</p>
										<p class="text-sm text-muted-foreground">
											{$t(quiz?.kind === 'Trivia' ? 'mc.questionCount' : 'ux.quizPage.songs', { values: { count: section.questionCount } })}
										</p>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</Card.Content>
			</Card.Root>

			{#if quiz.publicationStatus === 'Approved'}
				<div class="mx-auto mt-6 max-w-2xl">
					<Leaderboard quizId={quiz.id} />
				</div>
			{/if}

			<!-- Phones: repeat the two choices only once the main buttons have scrolled away -->
			{#if !primaryActionsVisible}
				<div
					transition:fly={{ y: 80, duration: 200 }}
					class="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
				>
					<div class="flex gap-2">
						<Button href={playHref} size="lg" class="h-12 flex-1 gap-2 px-3 text-base">
							<Play class="h-5 w-5" aria-hidden="true" />
							{$t('ux.quizPage.playSolo')}
						</Button>
						<Button href={hostHref} size="lg" variant="outline" class="h-12 flex-1 gap-2 px-3 text-base">
							<Tv class="h-5 w-5" aria-hidden="true" />
							{$t('ux.quizPage.host')}
						</Button>
					</div>
				</div>
			{/if}
		{/if}
	</main>
</div>
