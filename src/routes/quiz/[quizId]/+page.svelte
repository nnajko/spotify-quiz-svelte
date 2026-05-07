<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { getQuizRating, rateQuiz } from '$lib/api/ratings';
	import { getQuizFavorite, favoriteQuiz, unfavoriteQuiz } from '$lib/api/favorites';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { toast } from 'svelte-sonner';
	import type { Quiz, QuizRating, QuizFavorite } from '$lib/types/api';
	import StarRating from '$lib/components/app/StarRating.svelte';
	import FavoriteButton from '$lib/components/app/FavoriteButton.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import {
		Music,
		Gamepad2,
		Monitor,
		AlertCircle,
		Users,
		User
	} from '@lucide/svelte';
	import { SEO, JsonLd } from '$lib/components/seo';

	const SITE_URL = 'https://www.quizlas.se';

	// State
	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);
	let rating = $state<QuizRating | null>(null);
	let isSavingRating = $state(false);
	let favorite = $state<QuizFavorite | null>(null);
	let isTogglingFavorite = $state(false);

	const canRate = $derived(
		!!auth.user && !!quiz && quiz.ownerId !== auth.user.id
	);

	const quizId = $derived(page.params.quizId);
	const totalQuestions = $derived(
		quiz?.sections.reduce((sum, s) => sum + s.questions.length, 0) ?? 0
	);

	// Dynamic OG image URL for this quiz
	const ogImageUrl = $derived(
		quiz
			? `${SITE_URL}/og?title=${encodeURIComponent(quiz.title)}&description=${encodeURIComponent(quiz.description || '')}&type=quiz${quiz.coverImageUrl ? `&image=${encodeURIComponent(quiz.coverImageUrl)}` : ''}`
			: `${SITE_URL}/og-image.png`
	);

	// Quiz structured data for SEO. We attach aggregateRating only when we have ≥3 votes
	// and the rating fetch has resolved — otherwise Google's rich-results validator rejects
	// the schema (zero ratingValue / ratingCount). Threshold matches the UI display rule.
	const quizSchema = $derived.by(() => {
		if (!quiz) return null;
		const base: Record<string, unknown> = {
			'@type': 'Quiz',
			name: quiz.title,
			description: quiz.description,
			numberOfQuestions: totalQuestions,
			educationalLevel: 'beginner',
			about: {
				'@type': 'Thing',
				name: 'Music Trivia'
			}
		};
		if (rating && rating.average !== null && rating.count >= 3) {
			base.aggregateRating = {
				'@type': 'AggregateRating',
				ratingValue: rating.average.toFixed(2),
				ratingCount: rating.count,
				bestRating: 5,
				worstRating: 1
			};
		}
		return base;
	});

	onMount(async () => {
		await loadQuiz();
	});

	async function loadQuiz() {
		isLoading = true;
		error = null;

		const id = page.params.quizId;
		if (!id) {
			error = $t('quiz.notFound.title');
			isLoading = false;
			return;
		}

		const result = await getPublicQuiz(id);
		if (result.success) {
			quiz = result.data;
			// Fetch rating + favorite state in the background. Anonymous users get count-only
			// for both; logged-in users also see their own selections.
			getQuizRating(id).then((r) => {
				if (r.success) rating = r.data;
			});
			getQuizFavorite(id).then((r) => {
				if (r.success) favorite = r.data;
			});
		} else {
			error = translateError(result.error);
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
		const result = favorite?.favorited
			? await unfavoriteQuiz(quiz.id)
			: await favoriteQuiz(quiz.id);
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

	function playSolo() {
		goto(`/play/${quizId}`);
	}

	function hostForGroup() {
		goto(`/host/${quizId}`);
	}
</script>

{#if quiz}
	<SEO
		title={$t('quiz.pageTitle', { values: { title: quiz.title } })}
		description={quiz.description || $t('seo.quiz.defaultDescription')}
		url={`/quiz/${quizId}`}
		image={ogImageUrl}
	/>
	{#if quizSchema}
		<JsonLd schema={quizSchema} />
	{/if}
{:else}
	<SEO
		title={$t('quiz.pageTitleLoading')}
		description={$t('seo.quiz.defaultDescription')}
		url={`/quiz/${quizId}`}
	/>
{/if}

<div class="min-h-screen bg-background">
	<!-- Header -->
	<header class="border-b">
		<div class="container flex h-14 items-center">
			<a href="/" class="flex items-center gap-2">
				<div class="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
					<Music class="h-4 w-4 text-primary-foreground" />
				</div>
				<span class="font-bold">{$t('common.brand')}</span>
			</a>
		</div>
	</header>

	<main class="container py-8">
		{#if isLoading}
			<Card.Root class="max-w-2xl mx-auto">
				<Card.Header class="text-center">
					<Skeleton class="h-16 w-16 rounded-full mx-auto mb-4" />
					<Skeleton class="h-8 w-3/4 mx-auto mb-2" />
					<Skeleton class="h-4 w-full mx-auto" />
				</Card.Header>
				<Card.Content>
					<Skeleton class="h-32 w-full" />
				</Card.Content>
			</Card.Root>
		{:else if error}
			<Card.Root class="max-w-2xl mx-auto">
				<Card.Content class="flex flex-col items-center py-12">
					<AlertCircle class="h-12 w-12 text-destructive mb-4" />
					<h2 class="text-xl font-semibold mb-2">{$t('quiz.notFound.title')}</h2>
					<p class="text-muted-foreground text-center mb-4">{error}</p>
					<Button href="/">{$t('common.goHome')}</Button>
				</Card.Content>
			</Card.Root>
		{:else if quiz}
			<Card.Root class="max-w-2xl mx-auto overflow-hidden">
				<!-- Cover Image -->
				{#if quiz.coverImageUrl}
					<div class="relative aspect-[21/9] w-full overflow-hidden bg-muted">
						<img
							src={quiz.coverImageUrl}
							alt={quiz.title}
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
						<div class="flex h-16 w-16 items-center justify-center rounded-full bg-primary/20 mx-auto mb-4">
							<Music class="h-8 w-8 text-primary" />
						</div>
					{/if}
					<Card.Title class="text-2xl">{quiz.title}</Card.Title>
					<Card.Description class="text-base">{quiz.description}</Card.Description>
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
						<p class="text-xs text-muted-foreground text-center pt-1">
							{rating.myStars
								? $t('rating.youRatedX', { values: { stars: rating.myStars } })
								: $t('rating.rateThis')}
						</p>
					{/if}
				</Card.Header>
				<Card.Content>
					<!-- Quiz Stats -->
					<div class="flex justify-center gap-4 mb-8">
						<Badge variant="secondary" class="text-sm py-1 px-3">
							{$t('quizzes.section', { values: { count: quiz.sections.length } })}
						</Badge>
						<Badge variant="outline" class="text-sm py-1 px-3">
							{$t('quizzes.question', { values: { count: totalQuestions } })}
						</Badge>
					</div>

					<Separator class="my-6" />

					<!-- Mode Selection -->
					<div class="space-y-4">
						<h3 class="font-semibold text-center text-lg">{$t('quiz.modeSelection.title')}</h3>
						
						<div class="grid md:grid-cols-2 gap-4">
							<!-- Play Solo -->
							<button
								type="button"
								onclick={playSolo}
								class="flex flex-col items-center gap-4 rounded-xl border-2 p-6 text-center transition-all cursor-pointer hover:border-primary hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
							>
								<div class="flex h-16 w-16 items-center justify-center rounded-full bg-blue-500/20">
									<User class="h-8 w-8 text-blue-500" />
								</div>
								<div>
									<p class="text-lg font-semibold">{$t('quiz.modeSelection.playSolo.title')}</p>
									<p class="text-sm text-muted-foreground mt-1">
										{$t('quiz.modeSelection.playSolo.description')}
									</p>
								</div>
							</button>

							<!-- Host for Group -->
							<button
								type="button"
								onclick={hostForGroup}
								class="flex flex-col items-center gap-4 rounded-xl border-2 p-6 text-center transition-all cursor-pointer hover:border-primary hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
							>
								<div class="flex h-16 w-16 items-center justify-center rounded-full bg-purple-500/20">
									<Users class="h-8 w-8 text-purple-500" />
								</div>
								<div>
									<p class="text-lg font-semibold">{$t('quiz.modeSelection.hostGroup.title')}</p>
									<p class="text-sm text-muted-foreground mt-1">
										{$t('quiz.modeSelection.hostGroup.description')}
									</p>
								</div>
							</button>
						</div>
					</div>

					<Separator class="my-6" />

					<!-- Sections Preview -->
					<div class="space-y-4">
						<h4 class="font-semibold">{$t('play.intro.sections')}</h4>
						{#each quiz.sections as section, i}
							<div class="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
								<div class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-sm font-medium">
									{i + 1}
								</div>
								<div>
									<p class="font-medium">{section.title}</p>
									<p class="text-sm text-muted-foreground">
										{$t('quizzes.question', { values: { count: section.questions.length } })}
									</p>
								</div>
							</div>
						{/each}
					</div>
				</Card.Content>
			</Card.Root>
		{/if}
	</main>
</div>
