<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { startQuizPlay, completeQuizPlay } from '$lib/api/play-tracking';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import ErrorState, { errorKindFromCode } from '$lib/components/app/ErrorState.svelte';
	import { trackQuizStart } from '$lib/analytics';
	import type { Quiz, Question, Section } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import { Separator } from '$lib/components/ui/separator';
	import { Progress } from '$lib/components/ui/progress';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import PreviewPlayer from '$lib/components/app/PreviewPlayer.svelte';
	import {
		Music,
		Play,
		ChevronRight,
		ChevronLeft,
		CheckCircle,
		AlertCircle,
		Disc3,
		Star,
		CalendarDays,
		Flame
	} from '@lucide/svelte';
	import { isArtistMatch, isExactMatch } from '$lib/utils/fuzzy-match';
	import { Switch } from '$lib/components/ui/switch';
	import YearSlider from '$lib/components/live/YearSlider.svelte';
	import { eligibleYear, yearGuessPoints } from '$lib/utils/year-guess';
	import { finalSectionId, isTriviaQuestion, type SoloAnswer } from '$lib/utils/solo-scoring';
	import McOptions from '$lib/components/mc/McOptions.svelte';

	// Answer type for storing the question answer, the artist guess and (with the year step) the year
	type QuestionAnswer = SoloAnswer;

	// State
	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	let gameState = $state<'intro' | 'section-intro' | 'playing' | 'decisive'>('intro');
	let currentSectionIndex = $state(0);
	let currentQuestionIndex = $state(0);
	let answers = $state<Map<string, QuestionAnswer>>(new Map());
	let currentAnswer = $state('');
	let currentArtistAnswer = $state('');
	let currentYear = $state<number | null>(null);
	let showAnswer = $state(false);
	/** "Gissa året" (on by default); only shown when at least one song has a checked year. */
	let guessYear = $state(true);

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

	// Get current song info
	const currentSong = $derived(currentQuestion?.song ?? null);
	const finalId = $derived(finalSectionId(quiz));
	const isFinalRound = $derived(finalId !== null && currentSection?.id === finalId);
	const anyYearSongs = $derived(
		quiz?.sections.some((s) => s.questions.some((q) => eligibleYear(q.song) !== null)) ?? false
	);
	const currentYearAnswer = $derived(guessYear ? eligibleYear(currentSong) : null);
	const spotifyTrackId = $derived(currentSong?.identifier ?? null);
	const previewUrl = $derived(currentSong?.previewUrl ?? null);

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
		await loadQuiz();
	});

	onDestroy(() => {
		// PreviewPlayer manages its own audio lifecycle.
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
			// Party-only quizzes (started from a playlist) and ?mode=party are played as party rounds.
			if (result.data.isPartyOnly || (result.data.kind !== 'Trivia' && page.url.searchParams.get('mode') === 'party')) {
				goto(`/play/${id}/party`, { replaceState: true });
				return;
			}
			quiz = result.data;
			// Record the play session for creator analytics. Fire-and-forget — failures
			// shouldn't block gameplay. The sessionId is stashed so the results page can
			// mark the session completed.
			startQuizPlay(id, 'solo').then((r) => {
				if (r.success) {
					sessionStorage.setItem(`quiz_play_session_${id}`, r.data.sessionId);
				}
			});
			// Coming from the quiz page's "Spela nu" (?start=1): skip the duplicate intro screen.
			if (page.url.searchParams.get('start') === '1') {
				startQuiz();
			}
		} else {
		error = translateError(result.error);
		errorCode = result.error.code;
	}

	isLoading = false;
}

	// Focus the first input on mouse/trackpad devices only; on touch devices autofocus opens the
	// on-screen keyboard and pushes the audio player out of view.
	$effect(() => {
		const target =
			gameState === 'playing' && !showAnswer && !(currentQuestion && isTriviaQuestion(currentQuestion))
				? 'artist-input'
				: gameState === 'decisive'
					? 'decisive-input'
					: null;
		void currentQuestionIndex;
		if (!target || !window.matchMedia('(pointer: fine)').matches) return;
		queueMicrotask(() => document.getElementById(target)?.focus());
	});

	function startQuiz() {
		currentSectionIndex = 0;
		currentQuestionIndex = 0;
		answers.clear();
		currentAnswer = '';
		currentArtistAnswer = '';
		currentYear = null;
		showAnswer = false;
		if (quizId) trackQuizStart(quizId, 'solo');
		gameState = (quiz && quiz.sections.length > 1) ? 'section-intro' : 'playing';
	}

	/** Trivia: picking an option answers the question and reveals the right one. */
	function chooseOption(index: number) {
		const options = currentQuestion?.options;
		if (!currentQuestion || !options || showAnswer) return;
		answers.set(currentQuestion.id, { answer: options[index] ?? '', artist: '' });
		answers = new Map(answers);
		showAnswer = true;
	}

	function skipOption() {
		if (!currentQuestion || showAnswer) return;
		answers.set(currentQuestion.id, { answer: '', artist: '' });
		answers = new Map(answers);
		showAnswer = true;
	}

	function startSection() {
		currentAnswer = '';
		currentArtistAnswer = '';
		currentYear = null;
		showAnswer = false;
		gameState = 'playing';
	}

	function submitAnswer() {
		// Empty fields are allowed ("skip") and are scored as wrong.
		if (!currentQuestion) return;

		answers.set(currentQuestion.id, {
			answer: currentAnswer.trim(),
			artist: currentArtistAnswer.trim(),
			// Only songs with a year step carry a year (null = step shown but no guess)
			...(currentYearAnswer !== null ? { year: currentYear } : {})
		});
		answers = new Map(answers); // Trigger reactivity
		showAnswer = true;
	}

	function nextQuestion() {
		if (!quiz || !currentSection) return;

		currentAnswer = '';
		currentArtistAnswer = '';
		currentYear = null;
		showAnswer = false;

		// Move to next question or section
		if (currentQuestionIndex < currentSection.questions.length - 1) {
			currentQuestionIndex++;
		} else if (currentSectionIndex < quiz.sections.length - 1) {
			currentSectionIndex++;
			currentQuestionIndex = 0;
			gameState = 'section-intro';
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
	}

	let finishEarlyOpen = $state(false);

	/** Ends the game now; questions not reached count as wrong and are labelled on the results page. */
	function finishEarly() {
		finishEarlyOpen = false;
		sessionStorage.setItem(`quiz_finished_early_${quizId}`, String(answers.size));
		finishQuiz();
	}

	function finishQuiz() {
		const answersObj = Object.fromEntries(answers);
		sessionStorage.setItem(`quiz_answers_${quizId}`, JSON.stringify(answersObj));

		if (decisiveAnswer.trim()) {
			sessionStorage.setItem(`quiz_decisive_${quizId}`, decisiveAnswer.trim());
		}

		// Mark the analytics session completed. Fire-and-forget; the results page renders
		// regardless of whether this round-trip succeeds.
		const sessionId = sessionStorage.getItem(`quiz_play_session_${quizId}`);
		if (sessionId) {
			completeQuizPlay(sessionId);
			sessionStorage.removeItem(`quiz_play_session_${quizId}`);
		}

		goto(`/play/${quizId}/results`);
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

	<main id="main-content" class="container py-8">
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
			{@const kind = errorKindFromCode(errorCode ?? 'Quiz.NotFound')}
			<ErrorState
				{kind}
				title={kind === 'not-found' ? $t('play.notFound.title') : undefined}
				message={kind === 'generic' ? error : null}
				onRetry={loadQuiz}
				backHref="/explore"
				backLabel={$t('ux.quizPage.exploreOthers')}
			/>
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
					<p class="text-center text-sm text-muted-foreground">
						{quiz.kind === 'Trivia'
							? $t('mc.questionCount', { values: { count: totalQuestions } })
							: $t('ux.quizPage.songs', { values: { count: totalQuestions } })} · {$t('quizLength.soloShort', {
							values: { solo: estimateSoloMinutes(totalQuestions) }
						})}
					</p>

					{#if anyYearSongs}
						<label class="mx-auto mt-6 flex max-w-md items-start justify-between gap-3 rounded-lg border p-4 text-left">
							<span>
								<span class="flex items-center gap-2 font-medium">
									<CalendarDays class="size-4 text-primary" aria-hidden="true" />{$t('extras.solo.toggle')}
								</span>
								<span class="block text-sm text-muted-foreground">{$t('extras.solo.toggleDescription')}</span>
							</span>
							<Switch bind:checked={guessYear} class="mt-1" aria-label={$t('extras.solo.toggle')} />
						</label>
					{/if}

					{#if quiz.sections.length > 1}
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
											{$t('ux.quizPage.songs', { values: { count: section.questions.length } })}
										</p>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</Card.Content>
				<Card.Footer class="flex-col items-center gap-3">
					<Button size="lg" onclick={startQuiz}>
						<Play class="mr-2 h-5 w-5" />
						{$t('play.intro.startButton')}
					</Button>
					{#if quiz.kind !== 'Trivia'}
						<Button variant="link" size="sm" href="/play/{quizId}/party">{$t('mc.solo.tryParty')}</Button>
					{/if}
				</Card.Footer>
			</Card.Root>
		{:else if quiz && gameState === 'section-intro' && currentSection}
			<!-- Section Intro Screen -->
			<Card.Root class="max-w-2xl mx-auto">
				<Card.Content class="flex flex-col items-center text-center py-12 gap-6">
					<Badge variant="outline" class="text-sm py-1 px-3">
						{$t('play.sectionIntro.title', { values: { number: currentSectionIndex + 1, total: quiz.sections.length } })}
					</Badge>
					{#if isFinalRound}
						<p class="flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-lg font-extrabold text-primary-foreground">
							<Flame class="size-5" aria-hidden="true" />{$t('extras.solo.finalIntro')}
						</p>
					{/if}
					<h2 class="text-3xl md:text-4xl font-bold tracking-tight">{currentSection.title}</h2>
					{#if isFinalRound}
						<p class="-mt-2 text-muted-foreground">{$t('extras.solo.finalIntroBody')}</p>
					{/if}
					<p class="text-muted-foreground">
						{$t('play.sectionIntro.questionCount', { values: { count: currentSection.questions.length } })}
					</p>
					<Button size="lg" onclick={startSection} class="h-12 px-8 gap-2">
						<Play class="h-5 w-5" />
						{$t('play.sectionIntro.startButton')}
					</Button>
				</Card.Content>
			</Card.Root>
		{:else if quiz && gameState === 'playing' && currentSection && currentQuestion}
			<div class="max-w-2xl mx-auto">
				<!-- Progress Bar -->
				<div class="mb-6">
					<div class="flex justify-between text-sm text-muted-foreground mb-2">
						<span>{$t('play.game.questionOf', { values: { current: currentQuestionNumber(), total: totalQuestions } })}</span>
						<span>{$t('play.game.complete', { values: { percent: Math.round(progress) } })}</span>
					</div>
				<Progress
					value={Math.round(progress)}
					class="h-2"
					aria-label={$t('play.game.questionOf', { values: { current: currentQuestionNumber(), total: totalQuestions } })}
				/>
				<div class="mt-2 flex justify-end">
					<AlertDialog.Root bind:open={finishEarlyOpen}>
						<AlertDialog.Trigger>
							{#snippet child({ props })}
								<Button {...props} variant="ghost" size="sm" class="text-muted-foreground">
									{$t('play.finishEarly.action')}
								</Button>
							{/snippet}
						</AlertDialog.Trigger>
						<AlertDialog.Content>
							<AlertDialog.Header>
								<AlertDialog.Title>{$t('play.finishEarly.title')}</AlertDialog.Title>
								<AlertDialog.Description>
									{$t('play.finishEarly.description', { values: { answered: answeredCount, total: totalQuestions } })}
								</AlertDialog.Description>
							</AlertDialog.Header>
							<AlertDialog.Footer>
								<AlertDialog.Cancel>{$t('play.finishEarly.cancel')}</AlertDialog.Cancel>
								<AlertDialog.Action onclick={finishEarly}>{$t('play.finishEarly.confirm')}</AlertDialog.Action>
							</AlertDialog.Footer>
						</AlertDialog.Content>
					</AlertDialog.Root>
				</div>
				</div>

				<!-- Section Header -->
				<div class="mb-4">
					<Badge variant="outline" class="mb-2">
						{$t('play.game.section', { values: { number: currentSectionIndex + 1, title: currentSection.title } })}
					</Badge>
					{#if isFinalRound}
						<Badge class="mb-2 font-bold">{$t('extras.finalBadge')}</Badge>
					{/if}
				</div>

				<!-- Question Card -->
				<Card.Root>
					<Card.Content class="pt-6">
						{#if isTriviaQuestion(currentQuestion) && currentQuestion.options}
							{@const options = currentQuestion.options}
							{@const given = answers.get(currentQuestion.id)}
							{@const chosen = given && given.answer ? options.indexOf(given.answer) : null}
							{@const right = options.indexOf(currentQuestion.answer)}
							<div class="space-y-5" aria-live="polite">
								<p class="text-xl font-semibold leading-snug">{currentQuestion.question}</p>
								<McOptions {options} selected={chosen} correct={showAnswer ? right : null} onSelect={chooseOption} />
								{#if showAnswer}
									<p class="text-center font-medium {chosen === right ? 'text-primary' : 'text-destructive'}">
										{chosen === right
											? $t('mc.solo.correct')
											: $t('mc.solo.wrong', { values: { answer: currentQuestion.answer } })}
									</p>
									<Button class="w-full" onclick={nextQuestion}>
										{$t('play.game.nextQuestion')}
										<ChevronRight class="ml-2 h-4 w-4" />
									</Button>
								{:else}
									<Button class="w-full" variant="outline" onclick={skipOption}>{$t('play.game.skipQuestion')}</Button>
								{/if}
							</div>
						{:else if !showAnswer}
							<!-- Preview Player at top -->
							{#if previewUrl || spotifyTrackId}
								<div class="mb-6">
									<PreviewPlayer
										previewUrl={previewUrl}
										spotifyTrackId={spotifyTrackId ?? undefined}
										compact={true}
										hideSpotifyLink={true}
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
										onkeydown={(e) => e.key === 'Enter' && (currentAnswer.trim() || currentArtistAnswer.trim()) && submitAnswer()}
									/>
								</div>

								<!-- Question + answer input -->
								<div>
									<label for="answer-input" class="text-lg font-semibold mb-2 block">{currentQuestion.question}</label>
									<Input
										id="answer-input"
										placeholder={$t('play.game.answerPlaceholder')}
										bind:value={currentAnswer}
										onkeydown={(e) => e.key === 'Enter' && (currentAnswer.trim() || currentArtistAnswer.trim()) && submitAnswer()}
									/>
								</div>

								{#if currentYearAnswer !== null}
									<YearSlider bind:value={currentYear} id="solo-year" />
								{/if}

								<Button
									class="w-full"
									variant={!currentAnswer.trim() && !currentArtistAnswer.trim() && currentYear === null ? 'outline' : 'default'}
									onclick={submitAnswer}
								>
									{!currentAnswer.trim() && !currentArtistAnswer.trim() && currentYear === null
										? $t('play.game.skipQuestion')
										: $t('play.game.submitAnswer')}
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

								{#if currentYearAnswer !== null}
									{@const yp = yearGuessPoints(userAnswerData?.year, currentYearAnswer)}
									<div>
										<p class="text-lg font-semibold mb-2">{$t('extras.slider.label')}</p>
										<div class="p-4 rounded-lg {yp > 0
											? 'bg-green-500/10 border border-green-500/30'
											: 'bg-red-500/10 border border-red-500/30'}">
											<div class="flex items-start gap-3">
												<CalendarDays class="h-5 w-5 mt-0.5 {yp > 0 ? 'text-green-500' : 'text-red-500'}" />
												<div>
													<p class="font-medium {yp > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}">
														{currentYearAnswer}
														{#if yp > 0}· {$t('extras.solo.yearPointsShort', { values: { points: yp * (isFinalRound ? 2 : 1) } })}{/if}
													</p>
													<p class="text-sm text-muted-foreground">
														{#if userAnswerData?.year == null}
															{$t('extras.yearResult.none')}
														{:else}
															{@const diff = Math.abs(userAnswerData.year - currentYearAnswer)}
															{userAnswerData.year} · {diff === 0
																? $t('extras.yearResult.exact')
																: yp > 0
																	? $t('extras.yearResult.close', { values: { diff } })
																	: $t('extras.yearResult.off', { values: { diff } })}
														{/if}
													</p>
												</div>
											</div>
										</div>
									</div>
								{/if}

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
											{#if previewUrl || spotifyTrackId}
												<PreviewPlayer
													previewUrl={previewUrl}
													spotifyTrackId={spotifyTrackId ?? undefined}
													songTitle={currentSong.title}
													songArtist={currentSong.artist}
													compact={true}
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
					<Progress value={100} class="h-2" aria-label={$t('play.decisive.title')} />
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
