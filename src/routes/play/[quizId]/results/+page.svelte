<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { t } from '$lib/i18n';
	import { trackQuizComplete } from '$lib/analytics';
	import { isExactMatch, isArtistMatch } from '$lib/utils/fuzzy-match';
	import type { Quiz, Question } from '$lib/types/api';

	import { scoreSolo, type SoloAnswer } from '$lib/utils/solo-scoring';
	import { eligibleYear, yearGuessPoints } from '$lib/utils/year-guess';

	// Answer type matching play page
	type QuestionAnswer = SoloAnswer;
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import PreviewPlayer from '$lib/components/app/PreviewPlayer.svelte';
	import Leaderboard from '$lib/components/app/Leaderboard.svelte';
	import ReportDialog from '$lib/components/app/ReportDialog.svelte';
	import { Progress } from '$lib/components/ui/progress';
	import { submitQuizScore, type QuizScoreResult } from '$lib/api/leaderboard';
	import {
		Trophy,
		CheckCircle,
		XCircle,
		AlertCircle,
		RotateCcw,
		Share2,
		Disc3,
		Star,
		Music,
		Sparkles,
		CalendarDays,
		Flame
	} from '@lucide/svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { toast } from 'svelte-sonner';

	// State
	let quiz = $state<Quiz | null>(null);
	let answers = $state<Record<string, QuestionAnswer>>({});
	// Number of answered questions when the player used "Avsluta och se resultat"; null for a full game.
	let earlyFinishAnswered = $state<number | null>(null);
	let decisiveAnswer = $state<string | null>(null);
	let isLoading = $state(true);
	let scoreResult = $state<QuizScoreResult | null>(null);
	let leaderboardRefresh = $state(0);

	const quizId = $derived(page.params.quizId);

	// Calculate results
	const allQuestions = $derived(
		quiz?.sections.flatMap((s) => s.questions) ?? []
	);
	
	// Same rules as the server: 1 point each for answer and artist, the final round doubled.
	const score = $derived(scoreSolo(quiz, answers));
	const correctAnswers = $derived(score.correctAnswers);
	const correctArtists = $derived(score.correctArtists);
	const totalQuestions = $derived(allQuestions.length);
	const totalPoints = $derived(score.points);
	const maxPoints = $derived(score.maxPoints);
	/** Year points only show when the player had the year step on. */
	const showYearPoints = $derived(
		score.maxYearPoints > 0 && Object.values(answers).some((a) => a.year !== undefined)
	);
	const percentage = $derived(
		maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0
	);

	onMount(async () => {
		const id = page.params.quizId;
		if (!id) {
			isLoading = false;
			return;
		}

		// Load answers from sessionStorage
		const storedAnswers = sessionStorage.getItem(`quiz_answers_${id}`);
		if (storedAnswers) {
			answers = JSON.parse(storedAnswers);
		}
		
		const finishedEarly = sessionStorage.getItem(`quiz_finished_early_${id}`);
		if (finishedEarly !== null) {
			earlyFinishAnswered = Number(finishedEarly);
		}

		// Load decisive answer from sessionStorage
		const storedDecisiveAnswer = sessionStorage.getItem(`quiz_decisive_${id}`);
		if (storedDecisiveAnswer) {
			decisiveAnswer = storedDecisiveAnswer;
		}

		// Load quiz
		const result = await getPublicQuiz(id);
		if (result.success) {
			quiz = result.data;
			trackQuizComplete(id, 'solo', percentage);
			if (result.data.publicationStatus === 'Approved' && storedAnswers) {
				void submitScore(id, storedAnswers);
			}
		}
		isLoading = false;
	});

	// The server re-scores the raw answers for the leaderboard. Each finished play is submitted
	// once: reloading the results page doesn't count as another play.
	async function submitScore(id: string, storedAnswers: string) {
		const submittedKey = `quiz_score_submitted_${id}`;
		try {
			if (sessionStorage.getItem(submittedKey) === storedAnswers) return;
		} catch {
			// Storage unavailable - submitting again is harmless (best score is kept).
		}

		const result = await submitQuizScore(id, answers);
		if (!result.success) return;

		scoreResult = result.data;
		leaderboardRefresh += 1;
		try {
			sessionStorage.setItem(submittedKey, storedAnswers);
		} catch {
			// Ignore.
		}
	}

	function getGrade(): { emoji: string; messageKey: string; color: string } {
		if (percentage >= 90) return { emoji: '🏆', messageKey: 'results.grades.outstanding', color: 'text-yellow-500' };
		if (percentage >= 70) return { emoji: '🎉', messageKey: 'results.grades.great', color: 'text-green-500' };
		if (percentage >= 50) return { emoji: '👍', messageKey: 'results.grades.good', color: 'text-blue-500' };
		return { emoji: '💪', messageKey: 'results.grades.practice', color: 'text-orange-500' };
	}

	async function shareResults() {
		const text = $t('results.shareText', { values: { points: totalPoints, maxPoints: maxPoints, percent: percentage, title: quiz?.title } });
		const url = `${window.location.origin}/quiz/${quizId}`;

		if (navigator.share) {
			try {
				await navigator.share({ title: quiz?.title, text, url });
			} catch {
				// User cancelled or error
			}
		} else {
			await navigator.clipboard.writeText(`${text}\n${url}`);
			toast.success($t('results.toast.linkCopied'));
		}
	}

	function playAgain() {
		sessionStorage.removeItem(`quiz_answers_${quizId}`);
		sessionStorage.removeItem(`quiz_finished_early_${quizId}`);
		window.location.href = `/quiz/${quizId}?preview=1`;
	}

	const grade = $derived(getGrade());
</script>

<svelte:head>
	<title>{quiz?.title ? $t('results.pageTitle', { values: { title: quiz.title } }) : $t('results.pageTitleDefault')}</title>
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
				<Card.Header class="text-center">
					<Skeleton class="h-16 w-16 rounded-full mx-auto mb-4" />
					<Skeleton class="h-8 w-48 mx-auto mb-2" />
					<Skeleton class="h-6 w-32 mx-auto" />
				</Card.Header>
			</Card.Root>
		{:else if quiz}
			<div class="max-w-2xl mx-auto space-y-6">
				<!-- Score Card -->
				<Card.Root>
					<Card.Header class="text-center pb-2">
						<div class="text-6xl mb-4">{grade.emoji}</div>
						<Card.Title class="text-3xl {grade.color}">{$t(grade.messageKey)}</Card.Title>
						<Card.Description class="text-lg">{quiz.title}</Card.Description>
						{#if quiz.ownerUsername && quiz.ownerDisplayName}
							<p class="text-sm text-muted-foreground">
								{$t('ux.quizPage.createdBy')}
								<a href={`/u/${encodeURIComponent(quiz.ownerUsername)}`} class="font-medium text-primary hover:underline">
									{quiz.ownerDisplayName}
								</a>
							</p>
						{/if}
					</Card.Header>
					<Card.Content class="text-center">
						<div class="text-5xl font-bold mb-2">
							{totalPoints}/{maxPoints}
						</div>
						<p class="text-lg text-muted-foreground mb-2">{$t('results.score', { values: { percent: percentage } })}</p>
						<p class="text-sm text-muted-foreground {showYearPoints || score.finalSectionId ? 'mb-2' : 'mb-6'}">
							{$t('results.scoreBreakdown', { values: { answers: correctAnswers, artists: correctArtists, total: totalQuestions } })}
						</p>
						{#if score.finalSectionId}
							<p class="mb-2 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
								<Flame class="size-4 text-primary" aria-hidden="true" />{$t('extras.solo.finalIntroBody')}
							</p>
						{/if}
						{#if showYearPoints}
							<p class="mb-6 flex items-center justify-center gap-1.5 font-semibold text-primary">
								<CalendarDays class="size-4" aria-hidden="true" />
								{$t('extras.solo.yearPoints', { values: { points: score.yearPoints, max: score.maxYearPoints } })}
							</p>
						{:else if score.finalSectionId}
							<div class="mb-4"></div>
						{/if}
						{#if earlyFinishAnswered !== null}
							<p class="text-sm text-muted-foreground mb-6 -mt-4">
								{$t('results.earlyFinish', { values: { answered: earlyFinishAnswered, total: totalQuestions } })}
							</p>
						{/if}

					<!-- Score Bar -->
					<Progress
						value={percentage}
						class="h-4 max-w-xs mx-auto mb-6"
						aria-label={$t('results.score', { values: { percent: percentage } })}
					/>

						<div class="flex justify-center gap-4">
							<Button variant="outline" onclick={playAgain}>
								<RotateCcw class="mr-2 h-4 w-4" />
								{$t('results.playAgain')}
							</Button>
							<Button onclick={shareResults}>
								<Share2 class="mr-2 h-4 w-4" />
								{$t('common.share')}
							</Button>
						</div>
					</Card.Content>
				</Card.Root>

				{#if quiz.publicationStatus === 'Approved'}
					<Leaderboard quizId={quiz.id} myResult={scoreResult} refreshKey={leaderboardRefresh} />
				{/if}

				<!-- Answers Review -->
				<Card.Root>
					<Card.Header>
						<Card.Title>{$t('results.review.title')}</Card.Title>
						<Card.Description>{$t('results.review.description')}</Card.Description>
					</Card.Header>
					<Card.Content>
						{#each quiz.sections as section, sectionIndex}
							<div class="mb-6 last:mb-0">
								<h3 class="font-semibold mb-3 flex items-center gap-2">
									<Badge variant="outline">{$t('results.review.section', { values: { number: sectionIndex + 1 } })}</Badge>
									{section.title}
									{#if section.id === score.finalSectionId}
										<Badge class="font-bold">{$t('extras.finalBadge')}</Badge>
									{/if}
								</h3>
								<div class="space-y-3">
								{#each section.questions as question, questionIndex}
									{@const userAnswerData = answers[question.id]}
									{@const notReached = earlyFinishAnswered !== null && !(question.id in answers)}
									{@const answerCorrect = isExactMatch(userAnswerData?.answer, question.answer)}
									{@const artistCorrect = isArtistMatch(userAnswerData?.artist, question.song?.artist)}
									{@const song = question.song}
									{@const bothCorrect = answerCorrect && artistCorrect}
									{@const bothWrong = !answerCorrect && !artistCorrect}
									<div
										class="p-4 rounded-lg border {bothCorrect
											? 'bg-green-500/5 border-green-500/20'
											: bothWrong
												? 'bg-red-500/5 border-red-500/20'
												: 'bg-yellow-500/5 border-yellow-500/20'}"
									>
										<div class="flex items-start gap-3">
											{#if bothCorrect}
												<CheckCircle class="h-5 w-5 text-green-500 mt-0.5 shrink-0" />
											{:else if bothWrong}
												<XCircle class="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
											{:else}
												<AlertCircle class="h-5 w-5 text-yellow-500 mt-0.5 shrink-0" />
											{/if}
											<div class="flex-1 min-w-0">
												<p class="font-medium mb-2">{question.question}</p>
												{#if notReached}
													<Badge variant="outline" class="mb-2">{$t('results.review.notReached')}</Badge>
												{/if}
												
												<!-- Answer result -->
												<div class="text-sm mb-1">
													<span class="text-muted-foreground">{$t('results.review.yourAnswer')}</span>
													<span class={answerCorrect ? 'text-green-600' : 'text-red-600'}>
														{userAnswerData?.answer || $t('results.review.noAnswer')}
													</span>
													{#if answerCorrect}
														<span class="ml-1 inline-flex items-center gap-0.5 text-xs font-medium text-green-700 dark:text-green-400">
															<CheckCircle class="inline-block h-3.5 w-3.5" aria-hidden="true" />{$t('ux.results.correct')}
														</span>
													{:else}
														<span class="ml-1 inline-flex items-center gap-0.5 text-xs font-medium text-red-700 dark:text-red-400">
															<XCircle class="inline-block h-3.5 w-3.5" aria-hidden="true" />{$t('ux.results.wrong')}
														</span>
													{/if}
												</div>
												{#if !answerCorrect}
													<p class="text-sm text-muted-foreground mb-2">
														{$t('results.review.correctAnswer')} <span class="font-medium">{question.answer}</span>
													</p>
												{/if}
												
												<!-- Artist result -->
												<div class="text-sm mb-1">
													<span class="text-muted-foreground">{$t('results.review.yourArtist')}</span>
													<span class={artistCorrect ? 'text-green-600' : 'text-red-600'}>
														{userAnswerData?.artist || $t('results.review.noAnswer')}
													</span>
													{#if artistCorrect}
														<span class="ml-1 inline-flex items-center gap-0.5 text-xs font-medium text-green-700 dark:text-green-400">
															<CheckCircle class="inline-block h-3.5 w-3.5" aria-hidden="true" />{$t('ux.results.correct')}
														</span>
													{:else}
														<span class="ml-1 inline-flex items-center gap-0.5 text-xs font-medium text-red-700 dark:text-red-400">
															<XCircle class="inline-block h-3.5 w-3.5" aria-hidden="true" />{$t('ux.results.wrong')}
														</span>
													{/if}
												</div>
												{#if !artistCorrect && song}
													<p class="text-sm text-muted-foreground mb-2">
														{$t('results.review.correctArtist')} <span class="font-medium">{song.artist}</span>
													</p>
												{/if}
												{#if showYearPoints && eligibleYear(song) !== null && userAnswerData?.year != null}
													{@const yp = yearGuessPoints(userAnswerData.year, eligibleYear(song))}
													<p class="text-sm mb-1 flex items-center gap-1.5">
														<CalendarDays class="size-3.5 text-muted-foreground" aria-hidden="true" />
														<span class="text-muted-foreground">{$t('extras.yearLabel')}:</span>
														<span class={yp > 0 ? 'text-green-600' : 'text-red-600'}>{userAnswerData.year}</span>
														<span class="text-muted-foreground">({song?.year})</span>
														{#if yp > 0}<span class="text-xs font-medium text-primary">{$t('extras.solo.yearPointsShort', { values: { points: yp } })}</span>{/if}
													</p>
												{/if}
												
												<!-- Song info -->
												{#if song}
													<div class="mt-3 p-3 rounded-md bg-background/50 flex items-center gap-3">
														<div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 shrink-0">
															<Disc3 class="h-5 w-5 text-primary" />
														</div>
														<div class="flex-1 min-w-0">
															<p class="text-sm font-medium truncate">{song.title}</p>
															<p class="text-xs text-muted-foreground truncate">
																{song.artist} - {song.album} ({song.year})
															</p>
														</div>
														{#if song.previewUrl || song.identifier}
															<PreviewPlayer
																previewUrl={song.previewUrl}
																spotifyTrackId={song.identifier}
																songTitle={song.title}
																songArtist={song.artist}
																compact={true}
															/>
														{/if}
													</div>
												{/if}
												<div class="mt-2 flex justify-end">
													<ReportDialog quizId={quiz.id} questionId={question.id} context={question.question} />
												</div>
											</div>
										</div>
									</div>
								{/each}
								</div>
							</div>
							{#if sectionIndex < quiz.sections.length - 1}
								<Separator class="my-6" />
							{/if}
						{/each}
					</Card.Content>
				</Card.Root>

				<!-- Decisive Question (Tiebreaker) -->
				{#if quiz.decisiveQuestion && quiz.decisiveQuestion.trim()}
					<Card.Root>
						<Card.Header>
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/20">
									<Star class="h-5 w-5 text-amber-500" />
								</div>
								<div>
									<Card.Title class="text-lg">{$t('results.decisive.title')}</Card.Title>
								</div>
							</div>
						</Card.Header>
						<Card.Content>
							<p class="font-medium mb-4">{quiz.decisiveQuestion}</p>
							<div class="space-y-3">
								<div class="p-3 rounded-lg bg-muted/50 border">
									<p class="text-sm text-muted-foreground">{$t('results.decisive.yourAnswer')}</p>
									<p class="font-medium">{decisiveAnswer || $t('results.decisive.noAnswer')}</p>
								</div>
								<div class="p-3 rounded-lg bg-green-500/10 border border-green-500/30">
									<p class="text-sm text-muted-foreground">{$t('results.decisive.correctAnswer')}</p>
									<p class="font-medium text-green-700 dark:text-green-400">{quiz.decisiveAnswer}</p>
								</div>
							</div>
						</Card.Content>
					</Card.Root>
				{/if}

				<!-- CTA -->
				<Card.Root class="bg-muted/50">
					<Card.Content class="flex flex-col items-center py-8">
						<h3 class="font-semibold text-lg mb-2">{$t('ux.results.ctaTitle')}</h3>
						<p class="text-muted-foreground text-center mb-4">
							{$t('ux.results.ctaDescription')}
						</p>
						<Button href={auth.isAuthenticated ? '/quizzes/new' : '/register'} size="lg">
							<Sparkles class="mr-2 h-4 w-4" aria-hidden="true" />
							{$t('ux.results.ctaButton')}
						</Button>
					</Card.Content>
				</Card.Root>
			</div>
		{/if}
	</main>
</div>
