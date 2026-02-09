<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { isSpotifyConnected, initiateSpotifyAuth } from '$lib/api/spotify';
	import { spotifyPlayer } from '$lib/stores/spotify-player.svelte';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { trackQuizStart } from '$lib/analytics';
	import type { Quiz, Question, Section } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import SpotifyPlayer from '$lib/components/app/SpotifyPlayer.svelte';
	import {
		Music,
		Play,
		ChevronRight,
		ChevronLeft,
		CheckCircle,
		AlertCircle,
		Disc3,
		Star
	} from '@lucide/svelte';
	import { isArtistMatch, isExactMatch } from '$lib/utils/fuzzy-match';

	// Answer type for storing both question answer and artist guess
	type QuestionAnswer = {
		answer: string;
		artist: string;
	};

	// State
	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);
	let gameState = $state<'intro' | 'playing' | 'decisive'>('intro');
	let currentSectionIndex = $state(0);
	let currentQuestionIndex = $state(0);
	let answers = $state<Map<string, QuestionAnswer>>(new Map());
	let currentAnswer = $state('');
	let currentArtistAnswer = $state('');
	let showAnswer = $state(false);
	let hasSpotifyToken = $state(false);
	
	// Decisive question state
	let decisiveAnswer = $state('');
	let showDecisiveAnswer = $state(false);

	const quizId = $derived(page.params.quizId);
	const currentSection = $derived(quiz?.sections[currentSectionIndex] ?? null);
	const currentQuestion = $derived(currentSection?.questions[currentQuestionIndex] ?? null);
	const totalQuestions = $derived(
		quiz?.sections.reduce((sum, s) => sum + s.questions.length, 0) ?? 0
	);
	const answeredCount = $derived(answers.size);
	const progress = $derived(totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0);

	// Get current song info for Spotify player
	const currentSong = $derived(currentQuestion?.song ?? null);
	const spotifyTrackId = $derived(currentSong?.identifier ?? null);

	// Calculate which question number we're on overall
	const currentQuestionNumber = $derived(() => {
		if (!quiz) return 0;
		let count = 0;
		for (let i = 0; i < currentSectionIndex; i++) {
			count += quiz.sections[i].questions.length;
		}
		return count + currentQuestionIndex + 1;
	});

	onMount(async () => {
		hasSpotifyToken = isSpotifyConnected();
		await loadQuiz();
	});

	// Pause music when navigating away from the page
	onDestroy(() => {
		if (spotifyPlayer.isPlaying) {
			spotifyPlayer.pause();
		}
	});

	async function loadQuiz() {
		isLoading = true;
		error = null;

		const id = page.params.quizId;
		if (!id) {
			error = $t('play.idNotFound');
			isLoading = false;
			return;
		}

		const result = await getPublicQuiz(id);
		if (result.success) {
			quiz = result.data;
		} else {
		error = translateError(result.error);
	}

	isLoading = false;
}

	function startQuiz() {
		gameState = 'playing';
		currentSectionIndex = 0;
		currentQuestionIndex = 0;
		answers.clear();
		currentAnswer = '';
		currentArtistAnswer = '';
		showAnswer = false;
		if (quizId) trackQuizStart(quizId, 'solo');
	}

	function submitAnswer() {
		if (!currentQuestion || !currentAnswer.trim() || !currentArtistAnswer.trim()) return;

		answers.set(currentQuestion.id, {
			answer: currentAnswer.trim(),
			artist: currentArtistAnswer.trim()
		});
		answers = new Map(answers); // Trigger reactivity
		showAnswer = true;
		
		// Pause any playing track when showing the answer
		if (spotifyPlayer.isPlaying) {
			spotifyPlayer.pause();
		}
	}

	function nextQuestion() {
		if (!quiz || !currentSection) return;

		currentAnswer = '';
		currentArtistAnswer = '';
		showAnswer = false;

		// Move to next question or section
		if (currentQuestionIndex < currentSection.questions.length - 1) {
			currentQuestionIndex++;
		} else if (currentSectionIndex < quiz.sections.length - 1) {
			currentSectionIndex++;
			currentQuestionIndex = 0;
		} else {
			// All regular questions done - check for decisive question
			if (quiz.decisiveQuestion && quiz.decisiveQuestion.trim()) {
				gameState = 'decisive';
			} else {
				finishQuiz();
			}
		}
	}
	
	function submitDecisiveAnswer() {
		showDecisiveAnswer = true;
		
		// Pause any playing track
		if (spotifyPlayer.isPlaying) {
			spotifyPlayer.pause();
		}
	}

	function finishQuiz() {
		// Stop any playing music
		if (spotifyPlayer.isPlaying) {
			spotifyPlayer.pause();
		}
		
		// Store answers in sessionStorage for results page
		const answersObj = Object.fromEntries(answers);
		sessionStorage.setItem(`quiz_answers_${quizId}`, JSON.stringify(answersObj));
		
		// Store decisive answer if provided
		if (decisiveAnswer.trim()) {
			sessionStorage.setItem(`quiz_decisive_${quizId}`, decisiveAnswer.trim());
		}
		
		goto(`/play/${quizId}/results`);
	}

	async function connectSpotify() {
		sessionStorage.setItem('spotify_return_url', window.location.href);
		await initiateSpotifyAuth();
	}
</script>

<svelte:head>
	<title>{quiz?.title ? $t('play.pageTitle', { values: { title: quiz.title } }) : $t('play.pageTitleLoading')}</title>
</svelte:head>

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
				<Card.Header>
					<Skeleton class="h-8 w-3/4 mb-2" />
					<Skeleton class="h-4 w-full" />
				</Card.Header>
				<Card.Content>
					<Skeleton class="h-32 w-full" />
				</Card.Content>
			</Card.Root>
		{:else if error}
			<Card.Root class="max-w-2xl mx-auto">
				<Card.Content class="flex flex-col items-center py-12">
					<AlertCircle class="h-12 w-12 text-destructive mb-4" />
					<h2 class="text-xl font-semibold mb-2">{$t('play.notFound.title')}</h2>
					<p class="text-muted-foreground text-center mb-4">{error}</p>
					<Button href="/">{$t('common.goHome')}</Button>
				</Card.Content>
			</Card.Root>
		{:else if quiz && gameState === 'intro'}
			<Card.Root class="max-w-2xl mx-auto">
				<Card.Header class="text-center">
					<div class="flex h-16 w-16 items-center justify-center rounded-full bg-primary/20 mx-auto mb-4">
						<Music class="h-8 w-8 text-primary" />
					</div>
					<Card.Title class="text-2xl">{quiz.title}</Card.Title>
					<Card.Description class="text-base">{quiz.description}</Card.Description>
				</Card.Header>
				<Card.Content>
					<div class="flex justify-center gap-4 mb-6">
						<Badge variant="secondary" class="text-sm py-1 px-3">
							{$t('quizzes.section', { values: { count: quiz.sections.length } })}
						</Badge>
						<Badge variant="outline" class="text-sm py-1 px-3">
							{$t('quizzes.question', { values: { count: totalQuestions } })}
						</Badge>
					</div>

					<!-- Spotify Connection (Optional) -->
					<div class="p-4 rounded-lg bg-muted/50 mb-6">
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<Disc3 class="h-5 w-5 text-green-500" />
								<div>
									<p class="font-medium text-sm">{$t('play.intro.spotify.label')}</p>
									<p class="text-xs text-muted-foreground">
										{hasSpotifyToken ? $t('play.intro.spotify.connected') : $t('play.intro.spotify.notConnected')}
									</p>
								</div>
							</div>
							{#if !hasSpotifyToken}
								<Button variant="outline" size="sm" onclick={connectSpotify}>
									{$t('play.intro.spotify.connectButton')}
								</Button>
							{:else}
								<Badge variant="default" class="bg-green-500">{$t('play.intro.spotify.connectedBadge')}</Badge>
							{/if}
						</div>
					</div>

					<Separator class="my-6" />

					<div class="space-y-4">
						<h3 class="font-semibold">{$t('play.intro.sections')}</h3>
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
				<Card.Footer class="justify-center">
					<Button size="lg" onclick={startQuiz}>
						<Play class="mr-2 h-5 w-5" />
						{$t('play.intro.startButton')}
					</Button>
				</Card.Footer>
			</Card.Root>
		{:else if quiz && gameState === 'playing' && currentSection && currentQuestion}
			<div class="max-w-2xl mx-auto">
				<!-- Progress Bar -->
				<div class="mb-6">
					<div class="flex justify-between text-sm text-muted-foreground mb-2">
						<span>{$t('play.game.questionOf', { values: { current: currentQuestionNumber(), total: totalQuestions } })}</span>
						<span>{$t('play.game.complete', { values: { percent: Math.round(progress) } })}</span>
					</div>
				<div class="h-2 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label={$t('play.game.complete', { values: { percent: Math.round(progress) } })}>
					<div
						class="h-full bg-primary transition-all duration-300"
						style="width: {progress}%"
					></div>
				</div>
				</div>

				<!-- Section Header -->
				<div class="mb-4">
					<Badge variant="outline" class="mb-2">
						{$t('play.game.section', { values: { number: currentSectionIndex + 1, title: currentSection.title } })}
					</Badge>
				</div>

				<!-- Question Card -->
				<Card.Root>
					<Card.Content class="pt-6">
						{#if !showAnswer}
							<!-- Spotify Player at top -->
							{#if hasSpotifyToken && spotifyTrackId}
								<div class="mb-6">
									<SpotifyPlayer 
										spotifyTrackId={spotifyTrackId}
										compact={true}
										showConnectButton={false}
									/>
								</div>
							{/if}

							<div class="space-y-6">
								<!-- Artist question + input -->
								<div>
									<label for="artist-input" class="text-lg font-semibold mb-2 block">{$t('play.game.artistLabel')}</label>
									<Input
										id="artist-input"
										placeholder={$t('play.game.artistPlaceholder')}
										bind:value={currentArtistAnswer}
										onkeydown={(e) => e.key === 'Enter' && currentAnswer.trim() && currentArtistAnswer.trim() && submitAnswer()}
										autofocus
									/>
								</div>

								<!-- Question + answer input -->
								<div>
									<label for="answer-input" class="text-lg font-semibold mb-2 block">{currentQuestion.question}</label>
									<Input
										id="answer-input"
										placeholder={$t('play.game.answerPlaceholder')}
										bind:value={currentAnswer}
										onkeydown={(e) => e.key === 'Enter' && currentAnswer.trim() && currentArtistAnswer.trim() && submitAnswer()}
									/>
								</div>

								<Button
									class="w-full"
									onclick={submitAnswer}
									disabled={!currentAnswer.trim() || !currentArtistAnswer.trim()}
								>
									{$t('play.game.submitAnswer')}
								</Button>
							</div>
					{:else}
						{@const userAnswerData = answers.get(currentQuestion.id)}
						{@const answerCorrect = isExactMatch(userAnswerData?.answer, currentQuestion.answer)}
						{@const artistCorrect = isArtistMatch(userAnswerData?.artist, currentSong?.artist)}
						<div class="space-y-6" aria-live="polite">
								<!-- Artist question + result -->
								<div>
									<p class="text-lg font-semibold mb-2">{$t('play.game.artistLabel')}</p>
									<div class="p-4 rounded-lg {artistCorrect
										? 'bg-green-500/10 border border-green-500/30'
										: 'bg-red-500/10 border border-red-500/30'}">
										<div class="flex items-start gap-3">
											{#if artistCorrect}
												<CheckCircle class="h-5 w-5 text-green-500 mt-0.5" />
												<div>
													<p class="font-medium text-green-700 dark:text-green-400">{$t('play.game.correct')}</p>
													<p class="text-sm text-muted-foreground">
														{$t('play.game.yourArtist')} {userAnswerData?.artist}
													</p>
												</div>
											{:else}
												<AlertCircle class="h-5 w-5 text-red-500 mt-0.5" />
												<div>
													<p class="font-medium text-red-700 dark:text-red-400">{$t('play.game.incorrect')}</p>
													<p class="text-sm text-muted-foreground">
														{$t('play.game.yourArtist')} {userAnswerData?.artist}
													</p>
													<p class="text-sm mt-1">
														{$t('play.game.correctArtist')} <span class="font-medium">{currentSong?.artist}</span>
													</p>
												</div>
											{/if}
										</div>
									</div>
								</div>

								<!-- Question + answer result -->
								<div>
									<p class="text-lg font-semibold mb-2">{currentQuestion.question}</p>
									<div class="p-4 rounded-lg {answerCorrect
										? 'bg-green-500/10 border border-green-500/30'
										: 'bg-red-500/10 border border-red-500/30'}">
										<div class="flex items-start gap-3">
											{#if answerCorrect}
												<CheckCircle class="h-5 w-5 text-green-500 mt-0.5" />
												<div>
													<p class="font-medium text-green-700 dark:text-green-400">{$t('play.game.correct')}</p>
													<p class="text-sm text-muted-foreground">
														{$t('play.game.yourAnswer')} {userAnswerData?.answer}
													</p>
												</div>
											{:else}
												<AlertCircle class="h-5 w-5 text-red-500 mt-0.5" />
												<div>
													<p class="font-medium text-red-700 dark:text-red-400">{$t('play.game.incorrect')}</p>
													<p class="text-sm text-muted-foreground">
														{$t('play.game.yourAnswer')} {userAnswerData?.answer}
													</p>
													<p class="text-sm mt-1">
														{$t('play.game.correctAnswer')} <span class="font-medium">{currentQuestion.answer}</span>
													</p>
												</div>
											{/if}
										</div>
									</div>
								</div>

								<!-- Song Info with Spotify player (revealed after answering) -->
								{#if currentSong}
									<div class="p-4 rounded-lg bg-muted/50 border">
										<div class="flex items-center gap-3">
											<div class="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
												<Disc3 class="h-6 w-6 text-primary" />
											</div>
											<div class="flex-1 min-w-0">
												<p class="font-medium truncate">{currentSong.title}</p>
												<p class="text-sm text-muted-foreground truncate">
													{currentSong.artist} - {currentSong.album} ({currentSong.year})
												</p>
											</div>
											{#if hasSpotifyToken && spotifyTrackId}
												<SpotifyPlayer 
													spotifyTrackId={spotifyTrackId}
													songTitle={currentSong.title}
													songArtist={currentSong.artist}
													compact={true}
													showConnectButton={false}
												/>
											{/if}
										</div>
									</div>
								{/if}

								<Button class="w-full" onclick={nextQuestion}>
									{$t('play.game.nextQuestion')}
									<ChevronRight class="ml-2 h-4 w-4" />
								</Button>
							</div>
						{/if}
					</Card.Content>
				</Card.Root>
			</div>
		{:else if quiz && gameState === 'decisive'}
			<!-- Decisive Question -->
			<div class="max-w-2xl mx-auto">
				<!-- Progress Bar - 100% complete -->
				<div class="mb-6">
					<div class="flex justify-between text-sm text-muted-foreground mb-2">
						<span>{$t('play.decisive.title')}</span>
						<span>{$t('play.game.complete', { values: { percent: 100 } })}</span>
					</div>
					<div class="h-2 rounded-full bg-muted overflow-hidden">
						<div class="h-full bg-primary transition-all duration-300" style="width: 100%"></div>
					</div>
				</div>

				<!-- Decisive Question Card -->
				<Card.Root>
					<Card.Header class="text-center">
						<div class="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 mx-auto mb-2">
							<Star class="h-6 w-6 text-amber-500" />
						</div>
						<Card.Title>{$t('play.decisive.title')}</Card.Title>
						<Card.Description>{$t('play.decisive.subtitle')}</Card.Description>
					</Card.Header>
					<Card.Content>
						{#if !showDecisiveAnswer}
							<div class="space-y-6">
							<div>
								<label for="decisive-input" class="text-lg font-semibold mb-4 block">{quiz.decisiveQuestion}</label>
								<Input
									id="decisive-input"
									placeholder={$t('play.game.answerPlaceholder')}
									bind:value={decisiveAnswer}
									onkeydown={(e) => e.key === 'Enter' && submitDecisiveAnswer()}
									autofocus
								/>
							</div>

								<Button class="w-full" onclick={submitDecisiveAnswer}>
									{$t('play.decisive.submitAnswer')}
								</Button>
							</div>
						{:else}
							<div class="space-y-6">
								<p class="text-lg font-semibold">{quiz.decisiveQuestion}</p>
								
								<div class="space-y-3">
									<div class="p-4 rounded-lg bg-muted/50 border">
										<p class="text-sm text-muted-foreground">{$t('play.decisive.yourAnswer')}</p>
										<p class="font-medium">{decisiveAnswer || $t('results.review.noAnswer')}</p>
									</div>
									
									<div class="p-4 rounded-lg bg-green-500/10 border border-green-500/30">
										<p class="text-sm text-muted-foreground">{$t('play.decisive.correctAnswer')}</p>
										<p class="font-medium text-green-700 dark:text-green-400">{quiz.decisiveAnswer}</p>
									</div>
								</div>

								<Button class="w-full" onclick={finishQuiz}>
									{$t('play.decisive.seeResults')}
									<ChevronRight class="ml-2 h-4 w-4" />
								</Button>
							</div>
						{/if}
					</Card.Content>
				</Card.Root>
			</div>
		{/if}
	</main>
</div>
