<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { isSpotifyConnected } from '$lib/api/spotify';
	import { spotifyPlayer } from '$lib/stores/spotify-player.svelte';
	import { t } from '$lib/i18n';
	import { trackQuizComplete } from '$lib/analytics';
	import type { Quiz, Question } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import SpotifyPlayer from '$lib/components/app/SpotifyPlayer.svelte';
	import {
		CheckCircle,
		RotateCcw,
		Share2,
		Home,
		Disc3,
		ExternalLink,
		Monitor,
		Play,
		Star,
		Music
	} from '@lucide/svelte';
	import { toast } from 'svelte-sonner';

	// Playback mode type
	type PlaybackMode = 'premium' | 'links';

	// State
	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let hasSpotifyToken = $state(false);
	let playbackMode = $state<PlaybackMode>('links');

	const quizId = $derived(page.params.quizId);

	// Get all questions flattened with section info
	const allQuestionsWithSections = $derived(() => {
		if (!quiz) return [];
		const result: Array<{ question: Question; sectionTitle: string; sectionIndex: number; questionIndex: number }> = [];
		quiz.sections.forEach((section, sectionIndex) => {
			section.questions.forEach((question, questionIndex) => {
				result.push({
					question,
					sectionTitle: section.title,
					sectionIndex,
					questionIndex
				});
			});
		});
		return result;
	});

	const totalQuestions = $derived(allQuestionsWithSections().length);

	onMount(async () => {
		hasSpotifyToken = isSpotifyConnected();

		// Retrieve playback mode from session storage
		const storedMode = sessionStorage.getItem(`host_playback_mode_${page.params.quizId}`);
		if (storedMode === 'premium' || storedMode === 'links') {
			playbackMode = storedMode;
		}

		const id = page.params.quizId;
		if (!id) {
			isLoading = false;
			return;
		}

		// Load quiz
		const result = await getPublicQuiz(id);
		if (result.success) {
			quiz = result.data;
			trackQuizComplete(id, 'host');
		}
		isLoading = false;
	});

	function hostAgain() {
		window.location.href = `/host/${quizId}`;
	}

	function openInSpotify(trackId: string) {
		window.open(`spotify:track:${trackId}`, '_blank');
	}

	async function shareQuiz() {
		const url = `${window.location.origin}/quiz/${quizId}`;
		const text = `Play "${quiz?.title}" quiz!`;

		if (navigator.share) {
			try {
				await navigator.share({ title: quiz?.title, text, url });
			} catch {
				// User cancelled or error
			}
		} else {
			await navigator.clipboard.writeText(url);
			toast.success($t('quizzes.toast.linkCopied'));
		}
	}
</script>

<svelte:head>
	<title>{quiz?.title ? $t('host.summary.pageTitle', { values: { title: quiz.title } }) : $t('host.summary.pageTitleDefault')}</title>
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
			<Badge variant="secondary" class="ml-4">
				<Monitor class="h-3 w-3 mr-1" />
				Host Mode
			</Badge>
		</div>
	</header>

	<main class="container py-8">
		{#if isLoading}
			<Card.Root class="max-w-4xl mx-auto">
				<Card.Header class="text-center">
					<Skeleton class="h-16 w-16 rounded-full mx-auto mb-4" />
					<Skeleton class="h-8 w-48 mx-auto mb-2" />
					<Skeleton class="h-6 w-32 mx-auto" />
				</Card.Header>
			</Card.Root>
		{:else if quiz}
			<div class="max-w-4xl mx-auto space-y-6">
				<!-- Summary Header Card -->
				<Card.Root>
					<Card.Header class="text-center pb-2">
						<div class="flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20 mx-auto mb-4">
							<CheckCircle class="h-10 w-10 text-green-500" />
						</div>
						<Card.Title class="text-3xl text-green-600 dark:text-green-400">{$t('host.summary.title')}</Card.Title>
						<Card.Description class="text-lg">{quiz.title}</Card.Description>
					</Card.Header>
					<Card.Content class="text-center">
						<p class="text-muted-foreground mb-6">{$t('host.summary.description')}</p>

						<div class="flex justify-center gap-4 mb-6">
							<Badge variant="secondary" class="text-sm py-1 px-3">
								{$t('host.summary.totalQuestions', { values: { count: totalQuestions } })}
							</Badge>
							<Badge variant="outline" class="text-sm py-1 px-3">
								{$t('quizzes.section', { values: { count: quiz.sections.length } })}
							</Badge>
						</div>

						<div class="flex justify-center gap-4">
							<Button variant="outline" onclick={hostAgain}>
								<RotateCcw class="mr-2 h-4 w-4" />
								{$t('host.summary.hostAgain')}
							</Button>
							<Button onclick={shareQuiz}>
								<Share2 class="mr-2 h-4 w-4" />
								{$t('host.summary.shareQuiz')}
							</Button>
						</div>
					</Card.Content>
				</Card.Root>

				<!-- All Questions and Answers -->
				<Card.Root>
					<Card.Header>
						<Card.Title>{$t('results.review.title')}</Card.Title>
						<Card.Description>{$t('host.summary.description')}</Card.Description>
					</Card.Header>
					<Card.Content>
						{#each quiz.sections as section, sectionIndex}
							<div class="mb-8 last:mb-0">
								<h3 class="font-semibold mb-4 flex items-center gap-2">
									<Badge variant="outline">{$t('results.review.section', { values: { number: sectionIndex + 1 } })}</Badge>
									{section.title}
								</h3>
								<div class="space-y-4">
									{#each section.questions as question, questionIndex}
										{@const song = question.song}
										{@const questionNumber = quiz.sections.slice(0, sectionIndex).reduce((sum, s) => sum + s.questions.length, 0) + questionIndex + 1}
										<div class="p-5 rounded-lg border bg-card">
											<!-- Question Header -->
											<div class="flex items-start justify-between mb-4">
												<div class="flex-1">
													<Badge variant="secondary" class="mb-2">
														{$t('host.summary.question', { values: { number: questionNumber } })}
													</Badge>
													<p class="text-lg font-medium">{question.question}</p>
												</div>
											</div>

											<!-- Answer and Artist -->
											<div class="grid md:grid-cols-2 gap-4 mb-4">
												<!-- Correct Answer -->
												<div class="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
													<p class="text-xs font-medium text-green-600 dark:text-green-400 mb-1">
														{$t('host.summary.answer')}
													</p>
													<p class="text-xl font-bold text-green-700 dark:text-green-300">
														{question.answer}
													</p>
												</div>

												<!-- Artist -->
												{#if song}
													<div class="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
														<p class="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">
															{$t('host.summary.artist')}
														</p>
														<p class="text-xl font-bold text-blue-700 dark:text-blue-300">
															{song.artist}
														</p>
													</div>
												{/if}
											</div>

											<!-- Song Info with Playback -->
											{#if song}
												<div class="p-4 rounded-lg bg-muted/50 border flex items-center gap-4">
													<div class="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 shrink-0">
														<Disc3 class="h-6 w-6 text-primary" />
													</div>
													<div class="flex-1 min-w-0">
														<p class="font-medium truncate">{song.title}</p>
														<p class="text-sm text-muted-foreground truncate">
															{song.artist} - {song.album} ({song.year})
														</p>
													</div>
													<!-- Playback controls -->
													{#if playbackMode === 'premium' && hasSpotifyToken && song.identifier}
														<SpotifyPlayer
															spotifyTrackId={song.identifier}
															songTitle={song.title}
															songArtist={song.artist}
															compact={true}
															showConnectButton={false}
														/>
													{:else if song.identifier}
														<Button
															variant="outline"
															size="sm"
															onclick={() => openInSpotify(song.identifier)}
															class="gap-2"
														>
															<Play class="h-4 w-4" />
															{$t('host.summary.play')}
														</Button>
													{/if}
												</div>
											{/if}
										</div>
									{/each}
								</div>
							</div>
							{#if sectionIndex < quiz.sections.length - 1}
								<Separator class="my-8" />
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
									<Card.Title class="text-lg">{$t('host.summary.decisive.title')}</Card.Title>
								</div>
							</div>
						</Card.Header>
						<Card.Content>
							<p class="font-medium mb-4">{quiz.decisiveQuestion}</p>
							<div class="p-4 rounded-lg bg-green-500/10 border border-green-500/30">
								<p class="text-sm text-muted-foreground">{$t('host.summary.decisive.answer')}</p>
								<p class="font-medium text-green-700 dark:text-green-400">{quiz.decisiveAnswer}</p>
							</div>
						</Card.Content>
					</Card.Root>
				{/if}

				<!-- Back to Home CTA -->
				<Card.Root class="bg-muted/50">
					<Card.Content class="flex flex-col items-center py-8">
						<h3 class="font-semibold text-lg mb-2">{$t('results.cta.title')}</h3>
						<p class="text-muted-foreground text-center mb-4">
							{$t('results.cta.description')}
						</p>
						<Button href="/">
							<Home class="mr-2 h-4 w-4" />
							{$t('common.getStarted')}
						</Button>
					</Card.Content>
				</Card.Root>
			</div>
		{/if}
	</main>
</div>
