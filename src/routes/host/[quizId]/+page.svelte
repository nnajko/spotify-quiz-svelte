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
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import SpotifyPlayer from '$lib/components/app/SpotifyPlayer.svelte';
	import {
		Play,
		ChevronRight,
		Eye,
		AlertCircle,
		Disc3,
		Monitor,
		Link,
		ExternalLink,
		Star,
		Music
	} from '@lucide/svelte';

	// Playback mode type
	type PlaybackMode = 'premium' | 'links';

	// State
	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);
	let gameState = $state<'intro' | 'playing' | 'decisive'>('intro');
	let currentSectionIndex = $state(0);
	let currentQuestionIndex = $state(0);
	let showAnswer = $state(false);
	let hasSpotifyToken = $state(false);
	let playbackMode = $state<PlaybackMode>('links');
	
	// Decisive question state
	let showDecisiveAnswer = $state(false);

	const quizId = $derived(page.params.quizId);
	const currentSection = $derived(quiz?.sections[currentSectionIndex] ?? null);
	const currentQuestion = $derived(currentSection?.questions[currentQuestionIndex] ?? null);
	const totalQuestions = $derived(
		quiz?.sections.reduce((sum, s) => sum + s.questions.length, 0) ?? 0
	);

	// Get current song info
	const currentSong = $derived(currentQuestion?.song ?? null);
	const spotifyTrackId = $derived(currentSong?.identifier ?? null);
	const spotifyUri = $derived(spotifyTrackId ? `spotify:track:${spotifyTrackId}` : null);

	// Calculate current question number overall
	const currentQuestionNumber = $derived(() => {
		if (!quiz) return 0;
		let count = 0;
		for (let i = 0; i < currentSectionIndex; i++) {
			count += quiz.sections[i].questions.length;
		}
		return count + currentQuestionIndex + 1;
	});

	// Progress percentage
	const progress = $derived(totalQuestions > 0 ? (currentQuestionNumber() / totalQuestions) * 100 : 0);

	// Check if this is the last question
	const isLastQuestion = $derived(() => {
		if (!quiz || !currentSection) return false;
		return (
			currentSectionIndex === quiz.sections.length - 1 &&
			currentQuestionIndex === currentSection.questions.length - 1
		);
	});

	onMount(async () => {
		hasSpotifyToken = isSpotifyConnected();
		// Default to premium mode if user has Spotify connected
		if (hasSpotifyToken) {
			playbackMode = 'premium';
		}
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
			error = $t('host.notFound.title');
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

	function startHosting() {
		gameState = 'playing';
		currentSectionIndex = 0;
		currentQuestionIndex = 0;
		showAnswer = false;
		if (quizId) trackQuizStart(quizId, 'host');
	}

	function revealAnswer() {
		showAnswer = true;
		// Don't pause music - host can manually control playback if needed
	}

	function nextQuestion() {
		if (!quiz || !currentSection) return;

		showAnswer = false;

		// Pause any currently playing music
		if (spotifyPlayer.isPlaying) {
			spotifyPlayer.pause();
		}

		// Move to next question or section
		if (currentQuestionIndex < currentSection.questions.length - 1) {
			currentQuestionIndex++;
		} else if (currentSectionIndex < quiz.sections.length - 1) {
			currentSectionIndex++;
			currentQuestionIndex = 0;
		} else {
			// All regular questions done - check for decisive question
			if (quiz.decisiveQuestion && quiz.decisiveQuestion.trim()) {
				// Stop music for decisive question
				if (spotifyPlayer.isPlaying) {
					spotifyPlayer.pause();
				}
				gameState = 'decisive';
			} else {
				finishQuiz();
			}
		}
	}
	
	function revealDecisiveAnswer() {
		showDecisiveAnswer = true;
	}

	function finishQuiz() {
		// Stop any playing music
		if (spotifyPlayer.isPlaying) {
			spotifyPlayer.pause();
		}

		// Store playback mode for summary page
		sessionStorage.setItem(`host_playback_mode_${quizId}`, playbackMode);

		goto(`/host/${quizId}/summary`);
	}

	async function connectSpotify() {
		sessionStorage.setItem('spotify_return_url', window.location.href);
		await initiateSpotifyAuth();
	}

	function openInSpotify() {
		if (spotifyUri) {
			window.open(spotifyUri, '_blank');
		}
	}
</script>

<svelte:head>
	<title>{quiz?.title ? $t('host.pageTitle', { values: { title: quiz.title } }) : $t('host.pageTitleLoading')}</title>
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
			{#if gameState === 'playing'}
				<Badge variant="secondary" class="ml-4">
					<Monitor class="h-3 w-3 mr-1" />
					Host Mode
				</Badge>
			{/if}
		</div>
	</header>

	<main class="container py-8">
		{#if isLoading}
			<Card.Root class="max-w-3xl mx-auto">
				<Card.Header>
					<Skeleton class="h-8 w-3/4 mb-2" />
					<Skeleton class="h-4 w-full" />
				</Card.Header>
				<Card.Content>
					<Skeleton class="h-32 w-full" />
				</Card.Content>
			</Card.Root>
		{:else if error}
			<Card.Root class="max-w-3xl mx-auto">
				<Card.Content class="flex flex-col items-center py-12">
					<AlertCircle class="h-12 w-12 text-destructive mb-4" />
					<h2 class="text-xl font-semibold mb-2">{$t('host.notFound.title')}</h2>
					<p class="text-muted-foreground text-center mb-4">{error}</p>
					<Button href="/">{$t('common.goHome')}</Button>
				</Card.Content>
			</Card.Root>
		{:else if quiz && gameState === 'intro'}
			<!-- Intro Screen -->
			<Card.Root class="max-w-3xl mx-auto">
				<Card.Header class="text-center">
					<div class="flex h-16 w-16 items-center justify-center rounded-full bg-primary/20 mx-auto mb-4">
						<Monitor class="h-8 w-8 text-primary" />
					</div>
					<Card.Title class="text-2xl">{$t('host.intro.title')}</Card.Title>
					<Card.Description class="text-base">{$t('host.intro.description')}</Card.Description>
				</Card.Header>
				<Card.Content>
					<!-- Quiz Info -->
					<div class="text-center mb-6">
						<h3 class="text-xl font-semibold">{quiz.title}</h3>
						<p class="text-muted-foreground">{quiz.description}</p>
						<div class="flex justify-center gap-4 mt-3">
							<Badge variant="secondary" class="text-sm py-1 px-3">
								{$t('quizzes.section', { values: { count: quiz.sections.length } })}
							</Badge>
							<Badge variant="outline" class="text-sm py-1 px-3">
								{$t('quizzes.question', { values: { count: totalQuestions } })}
							</Badge>
						</div>
					</div>

					<Separator class="my-6" />

					<!-- Playback Mode Selection -->
					<div class="mb-6">
					<h4 class="font-medium mb-4" id="playback-mode-label">{$t('host.intro.playbackOption')}</h4>
					<div class="grid gap-4" role="radiogroup" aria-labelledby="playback-mode-label">
						<!-- Spotify Premium Option -->
						<button
							type="button"
							role="radio"
							aria-checked={playbackMode === 'premium'}
							onclick={() => playbackMode = 'premium'}
							class="flex items-start gap-4 rounded-lg border-2 p-4 text-left transition-colors cursor-pointer {playbackMode === 'premium' ? 'border-primary bg-primary/5' : 'border-muted bg-popover hover:bg-accent hover:text-accent-foreground'}"
						>
								<div class="flex h-10 w-10 items-center justify-center rounded-full bg-green-500/20 shrink-0">
									<Disc3 class="h-5 w-5 text-green-500" />
								</div>
								<div class="flex-1">
									<p class="font-medium">{$t('host.intro.spotifyPremium.title')}</p>
									<p class="text-sm text-muted-foreground">{$t('host.intro.spotifyPremium.description')}</p>
								</div>
							</button>

						<!-- Spotify Links Option -->
						<button
							type="button"
							role="radio"
							aria-checked={playbackMode === 'links'}
							onclick={() => playbackMode = 'links'}
							class="flex items-start gap-4 rounded-lg border-2 p-4 text-left transition-colors cursor-pointer {playbackMode === 'links' ? 'border-primary bg-primary/5' : 'border-muted bg-popover hover:bg-accent hover:text-accent-foreground'}"
						>
								<div class="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/20 shrink-0">
									<Link class="h-5 w-5 text-blue-500" />
								</div>
								<div class="flex-1">
									<p class="font-medium">{$t('host.intro.spotifyLinks.title')}</p>
									<p class="text-sm text-muted-foreground">{$t('host.intro.spotifyLinks.description')}</p>
								</div>
							</button>
						</div>
					</div>

					<!-- Spotify Connection (only for Premium mode) -->
					{#if playbackMode === 'premium'}
						<div class="p-4 rounded-lg bg-muted/50 mb-6">
							<div class="flex items-center justify-between">
								<div class="flex items-center gap-3">
									<Disc3 class="h-5 w-5 text-green-500" />
									<div>
										<p class="font-medium text-sm">{$t('host.intro.spotify.label')}</p>
										<p class="text-xs text-muted-foreground">
											{hasSpotifyToken ? $t('host.intro.spotify.connected') : $t('host.intro.spotify.notConnected')}
										</p>
									</div>
								</div>
								{#if !hasSpotifyToken}
									<Button variant="outline" size="sm" onclick={connectSpotify}>
										{$t('host.intro.spotify.connectButton')}
									</Button>
								{:else}
									<Badge variant="default" class="bg-green-500">{$t('host.intro.spotify.connectedBadge')}</Badge>
								{/if}
							</div>
						</div>
					{/if}

					<Separator class="my-6" />

					<!-- Sections Preview -->
					<div class="space-y-4">
						<h4 class="font-semibold">{$t('host.intro.sections')}</h4>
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
					<Button
						size="lg"
						onclick={startHosting}
						disabled={playbackMode === 'premium' && !hasSpotifyToken}
					>
						<Play class="mr-2 h-5 w-5" />
						{$t('host.intro.startButton')}
					</Button>
				</Card.Footer>
			</Card.Root>
		{:else if quiz && gameState === 'playing' && currentSection && currentQuestion}
			<!-- Playing Screen - Game Show Style -->
			<div class="max-w-3xl mx-auto">
				<!-- Progress Section -->
				<div class="mb-8">
					<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
						<span class="text-lg font-bold">
							{$t('host.game.questionOf', { values: { current: currentQuestionNumber(), total: totalQuestions } })}
						</span>
						<Badge variant="secondary" class="text-sm py-1.5 px-4 w-fit">
							<Music class="h-4 w-4 mr-2" />
							{$t('host.game.section', { values: { number: currentSectionIndex + 1, title: currentSection.title } })}
						</Badge>
					</div>
				<!-- Gradient Progress Bar -->
				<div class="h-3 rounded-full bg-muted overflow-hidden shadow-inner" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label={$t('host.game.questionOf', { values: { current: currentQuestionNumber(), total: totalQuestions } })}>
					<div
						class="h-full bg-gradient-to-r from-green-500 via-green-400 to-emerald-500 transition-all duration-500 ease-out"
						style="width: {progress}%"
					></div>
				</div>
				</div>

				{#if !showAnswer}
					<!-- BEFORE REVEAL: Game Show Layout -->
					
					<!-- Now Playing - Compact inline bar -->
					<div class="mb-6 flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-green-500/30 bg-green-500/5">
						<div class="flex items-center gap-3">
							<Disc3 class="h-5 w-5 text-green-500" />
							<span class="text-sm font-medium text-green-600 dark:text-green-400 uppercase tracking-wider">
								{spotifyPlayer.isPlaying ? $t('host.game.nowPlaying') : $t('host.game.playMusic')}
							</span>
						</div>
						
						<div class="flex items-center gap-2">
							{#if playbackMode === 'premium' && hasSpotifyToken && spotifyTrackId}
								<!-- Web Playback SDK controls -->
								<SpotifyPlayer
									spotifyTrackId={spotifyTrackId}
									hostMode={true}
									showConnectButton={false}
								/>
							{:else if spotifyUri}
								<!-- Spotify Link Button -->
								<Button 
									variant="outline" 
									onclick={openInSpotify} 
									class="gap-2 h-10 border-green-500/50 hover:bg-green-500/10 hover:border-green-500"
								>
									<Play class="h-4 w-4 text-green-500" />
									{$t('host.game.playInSpotify')}
									<ExternalLink class="h-4 w-4" />
								</Button>
							{/if}
						</div>
					</div>

					<!-- Questions Card - Two sections with clear visual hierarchy -->
					<Card.Root class="mb-8 shadow-xl border-2">
						<Card.Content class="p-0">
							<!-- Artist Section -->
							<div class="p-6 bg-muted/30 border-b">
								<div class="flex items-center gap-3 mb-3">
									<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
										<Music class="h-5 w-5 text-primary" />
									</div>
									<span class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
										{$t('host.game.artistLabel')}
									</span>
								</div>
							<p class="text-2xl md:text-3xl font-bold pl-13">
								{$t('host.game.artistQuestion')}
							</p>
							</div>
							
							<!-- Question Section - More prominent -->
							<div class="p-6 bg-primary/5">
								<div class="flex items-center gap-3 mb-3">
									<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
										<span class="text-primary font-bold">?</span>
									</div>
									<span class="text-sm font-semibold uppercase tracking-wider text-primary">
										{$t('host.game.questionLabel')}
									</span>
								</div>
								<p class="text-2xl md:text-3xl font-bold pl-13">
									{currentQuestion.question}
								</p>
							</div>
						</Card.Content>
					</Card.Root>

					<!-- Host Action Buttons - Large and prominent -->
					<div class="flex flex-col sm:flex-row justify-center gap-4">
						<Button 
							size="lg" 
							onclick={revealAnswer}
							class="h-14 px-8 text-lg gap-3 shadow-lg hover:shadow-xl transition-shadow"
						>
							<Eye class="h-6 w-6" />
							{$t('host.game.revealAnswer')}
						</Button>
						<Button 
							size="lg" 
							variant="outline" 
							onclick={nextQuestion}
							class="h-14 px-8 text-lg gap-3 border-2"
						>
							{$t('host.game.nextQuestion')}
							<ChevronRight class="h-6 w-6" />
						</Button>
					</div>
				{:else}
					<!-- AFTER REVEAL: Show answers -->
					<Card.Root class="mb-6 shadow-xl border-2">
						<Card.Content class="p-0">
							<!-- Artist Answer -->
							<div class="p-6 border-b">
								<div class="flex items-center gap-3 mb-3">
									<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
										<Music class="h-5 w-5 text-primary" />
									</div>
									<span class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
										{$t('host.game.artistLabel')}
									</span>
								</div>
								{#if currentSong}
									<div class="p-4 rounded-lg bg-green-500/10 border-2 border-green-500/30 ml-13">
										<p class="text-xl font-bold text-green-700 dark:text-green-400">
											{currentSong.artist}
										</p>
									</div>
								{/if}
							</div>
							
							<!-- Question Answer -->
							<div class="p-6 border-b">
								<div class="flex items-center gap-3 mb-3">
									<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
										<span class="text-primary font-bold">?</span>
									</div>
									<span class="text-sm font-semibold uppercase tracking-wider text-primary">
										{$t('host.game.questionLabel')}
									</span>
								</div>
								<p class="text-lg font-medium mb-3 pl-13">{currentQuestion.question}</p>
								<div class="p-4 rounded-lg bg-green-500/10 border-2 border-green-500/30 ml-13">
									<p class="text-xl font-bold text-green-700 dark:text-green-400">
										{currentQuestion.answer}
									</p>
								</div>
							</div>

							<!-- Song Info -->
							{#if currentSong}
								<div class="p-6 bg-muted/30">
									<div class="flex items-center gap-4">
										<div class="flex h-14 w-14 items-center justify-center rounded-lg bg-gradient-to-br from-green-500/20 to-green-600/20 border border-green-500/30">
											<Disc3 class="h-7 w-7 text-green-500" />
										</div>
										<div class="flex-1 min-w-0">
											<p class="text-lg font-bold truncate">{currentSong.title}</p>
											<p class="text-muted-foreground truncate">
												{currentSong.artist} • {currentSong.album} ({currentSong.year})
											</p>
										</div>
										{#if playbackMode === 'premium' && hasSpotifyToken && spotifyTrackId}
											<SpotifyPlayer
												spotifyTrackId={spotifyTrackId}
												songTitle={currentSong.title}
												songArtist={currentSong.artist}
												compact={true}
												showConnectButton={false}
											/>
										{:else if spotifyUri}
											<Button variant="outline" size="sm" onclick={openInSpotify} class="gap-2">
												<ExternalLink class="h-4 w-4" />
												{$t('host.game.openInSpotify')}
											</Button>
										{/if}
									</div>
								</div>
							{/if}
						</Card.Content>
					</Card.Root>

					<!-- Next Question Button -->
					<div class="flex justify-center">
						<Button 
							size="lg" 
							onclick={nextQuestion}
							class="h-14 px-10 text-lg gap-3 shadow-lg hover:shadow-xl transition-shadow"
						>
							{$t('host.game.nextQuestion')}
							<ChevronRight class="h-6 w-6" />
						</Button>
					</div>
				{/if}
			</div>
		{:else if quiz && gameState === 'decisive'}
			<!-- Decisive Question -->
			<div class="max-w-2xl mx-auto">
				<!-- Progress Bar - 100% complete -->
				<div class="mb-6">
					<div class="flex justify-between text-sm text-muted-foreground mb-2">
						<span>{$t('host.decisive.title')}</span>
						<Badge variant="outline">{$t('host.decisive.subtitle')}</Badge>
					</div>
					<div class="h-2 rounded-full bg-muted overflow-hidden">
						<div class="h-full bg-primary transition-all duration-300" style="width: 100%"></div>
					</div>
				</div>

				<!-- Decisive Question Card -->
				<Card.Root class="mb-6">
					<Card.Header class="text-center">
						<div class="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 mx-auto mb-2">
							<Star class="h-6 w-6 text-amber-500" />
						</div>
						<Card.Title>{$t('host.decisive.title')}</Card.Title>
						<Card.Description>{$t('host.decisive.subtitle')}</Card.Description>
					</Card.Header>
					<Card.Content>
						{#if !showDecisiveAnswer}
							<p class="text-lg font-semibold text-center">{quiz.decisiveQuestion}</p>
						{:else}
							<div class="space-y-4">
								<p class="text-lg font-semibold">{quiz.decisiveQuestion}</p>
								<div class="p-4 rounded-lg bg-green-500/10 border border-green-500/30">
									<p class="text-sm text-muted-foreground">{$t('host.decisive.answer')}</p>
									<p class="font-medium text-green-700 dark:text-green-400">{quiz.decisiveAnswer}</p>
								</div>
							</div>
						{/if}
					</Card.Content>
				</Card.Root>

				<!-- Host Controls -->
				<div class="flex justify-center gap-4">
					{#if !showDecisiveAnswer}
						<Button size="lg" onclick={revealDecisiveAnswer}>
							<Eye class="mr-2 h-5 w-5" />
							{$t('host.decisive.revealAnswer')}
						</Button>
						<Button size="lg" variant="outline" onclick={finishQuiz}>
							{$t('host.decisive.finishQuiz')}
							<ChevronRight class="ml-2 h-5 w-5" />
						</Button>
					{:else}
						<Button size="lg" onclick={finishQuiz}>
							{$t('host.decisive.finishQuiz')}
							<ChevronRight class="ml-2 h-5 w-5" />
						</Button>
					{/if}
				</div>
			</div>
		{/if}
	</main>
</div>
