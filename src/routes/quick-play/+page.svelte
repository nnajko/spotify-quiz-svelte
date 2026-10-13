<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import ErrorState, { errorKindFromCode, type ErrorKind } from '$lib/components/app/ErrorState.svelte';
	import { getRandomQuickSong } from '$lib/api/quick-song';
	import { isArtistMatch } from '$lib/utils/fuzzy-match';
	import type { Song } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import {
		Music,
		Flame,
		Loader2,
		Check,
		X,
		ArrowRight,
		AlertCircle,
		ExternalLink
	} from '@lucide/svelte';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import PreviewPlayer from '$lib/components/app/PreviewPlayer.svelte';
	import { SEO } from '$lib/components/seo';
	import { auth } from '$lib/stores/auth.svelte';

	type Phase = 'loading' | 'playing' | 'revealed' | 'error';

	let phase = $state<Phase>('loading');
	let song = $state<Song | null>(null);
	let loadError = $state<string | null>(null);
	let loadErrorKind = $state<ErrorKind>('generic');

	let artistInput = $state('');
	let titleInput = $state('');

	let artistCorrect = $state(false);
	let titleCorrect = $state(false);

	let streak = $state(0);
	let bestStreak = $state(0);
	let songsPlayed = $state(0);

	// Avoid serving the same song twice in a row within a session — server-side filter.
	let recentIds = $state<string[]>([]);
	const RECENT_BUFFER = 30;

	const allCorrect = $derived(artistCorrect && titleCorrect);

	async function loadNextSong() {
		phase = 'loading';
		artistInput = '';
		titleInput = '';
		artistCorrect = false;
		titleCorrect = false;
		loadError = null;
		loadErrorKind = 'generic';

		const result = await getRandomQuickSong(recentIds);
		if (result.success) {
			song = result.data;
			recentIds = [song.id, ...recentIds].slice(0, RECENT_BUFFER);
			phase = 'playing';
		} else {
			loadError = translateError(result.error);
			loadErrorKind = errorKindFromCode(result.error.code);
			phase = 'error';
		}
	}

	function checkAnswer(e: SubmitEvent) {
		e.preventDefault();
		if (!song || phase !== 'playing') return;

		// Reuse the quiz fuzzy matcher — its normalization (lowercase, strip "the",
		// punctuation, collapse spaces, 80% Levenshtein) works for both artist and title.
		artistCorrect = isArtistMatch(artistInput, song.artist);
		titleCorrect = isArtistMatch(titleInput, song.title);

		songsPlayed += 1;
		if (artistCorrect && titleCorrect) {
			streak += 1;
			if (streak > bestStreak) bestStreak = streak;
		} else {
			streak = 0;
		}
		phase = 'revealed';
	}

	function revealAnswer() {
		if (!song || phase !== 'playing') return;
		// Giving up — counts as a play, breaks the streak, doesn't credit either field.
		artistCorrect = false;
		titleCorrect = false;
		songsPlayed += 1;
		streak = 0;
		phase = 'revealed';
	}

	onMount(() => {
		loadNextSong();
	});
</script>

<SEO
	title={$t('quickPlay.pageTitle')}
	description={$t('seo.quickPlay.description')}
	url="/quick-play"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container max-w-2xl py-8">
			<div class="mb-6 text-center">
				<h1 class="text-3xl font-bold tracking-tight md:text-4xl">{$t('quickPlay.title')}</h1>
				<p class="mt-2 text-muted-foreground">{$t('quickPlay.description')}</p>
			</div>

			<!-- Streak panel -->
			<div class="mb-4 flex items-center justify-center gap-3">
				<Badge variant={streak > 0 ? 'default' : 'secondary'} class="gap-1 text-sm py-1 px-3">
					<Flame class="h-4 w-4" />
					{$t('quickPlay.streak', { values: { streak } })}
				</Badge>
				{#if bestStreak > 0}
					<Badge variant="outline" class="text-xs">
						{$t('quickPlay.best', { values: { streak: bestStreak } })}
					</Badge>
				{/if}
				{#if songsPlayed > 0}
					<Badge variant="outline" class="text-xs">
						{$t('quickPlay.played', { values: { count: songsPlayed } })}
					</Badge>
				{/if}
			</div>

			{#if !auth.isAuthenticated}
				<p class="mb-4 text-center text-xs text-muted-foreground">
					{$t('quickPlay.anonymousNotice')}
				</p>
			{/if}

			<Card.Root>
				<Card.Content class="pt-6">
					{#if phase === 'loading'}
						<div class="flex flex-col items-center gap-3 py-12">
							<Loader2 class="h-8 w-8 animate-spin text-muted-foreground" />
							<p class="text-sm text-muted-foreground">{$t('quickPlay.loading')}</p>
						</div>
					{:else if phase === 'error'}
						<ErrorState
							kind={loadErrorKind}
							message={loadErrorKind === 'generic' ? loadError : null}
							onRetry={loadNextSong}
						/>
					{:else if song}
						<!-- Preview, no track info revealed -->
						<div class="mb-6">
							<PreviewPlayer
								previewUrl={song.previewUrl}
								spotifyTrackId={song.identifier}
								compact={true}
								hideTrackInfo={true}
							/>
						</div>

						{#if phase === 'playing'}
							<form onsubmit={checkAnswer} class="space-y-4">
								<div class="space-y-2">
									<Label for="artist">{$t('quickPlay.fields.artist')}</Label>
									<Input
										id="artist"
										type="text"
										autocomplete="off"
										autocorrect="off"
										autocapitalize="off"
										spellcheck="false"
										bind:value={artistInput}
										placeholder={$t('quickPlay.placeholders.artist')}
									/>
								</div>
								<div class="space-y-2">
									<Label for="title">{$t('quickPlay.fields.title')}</Label>
									<Input
										id="title"
										type="text"
										autocomplete="off"
										autocorrect="off"
										autocapitalize="off"
										spellcheck="false"
										bind:value={titleInput}
										placeholder={$t('quickPlay.placeholders.title')}
									/>
								</div>
								<div class="flex flex-wrap gap-2">
									<Button type="submit" class="flex-1" disabled={!artistInput.trim() && !titleInput.trim()}>
										{$t('quickPlay.submit')}
									</Button>
									<Button type="button" variant="outline" onclick={revealAnswer}>
										{$t('quickPlay.reveal')}
									</Button>
									<Button type="button" variant="ghost" onclick={loadNextSong}>
										{$t('quickPlay.skip')}
									</Button>
								</div>
							</form>
						{:else if phase === 'revealed'}
							<div class="space-y-4">
								<div class="rounded-lg border p-4 {allCorrect ? 'border-green-500/40 bg-green-500/5' : 'border-amber-500/40 bg-amber-500/5'}">
									<div class="flex items-center gap-2 mb-2">
										{#if allCorrect}
											<Check class="h-5 w-5 text-green-500" />
											<span class="font-semibold text-green-500">{$t('quickPlay.result.correct')}</span>
										{:else if artistCorrect || titleCorrect}
											<Check class="h-5 w-5 text-amber-500" />
											<span class="font-semibold text-amber-500">{$t('quickPlay.result.partial')}</span>
										{:else}
											<X class="h-5 w-5 text-destructive" />
											<span class="font-semibold text-destructive">{$t('quickPlay.result.wrong')}</span>
										{/if}
									</div>

									<div class="space-y-1.5 text-sm">
										<div class="flex items-center gap-2">
											{#if artistCorrect}
												<Check class="h-3.5 w-3.5 text-green-500 shrink-0" />
											{:else}
												<X class="h-3.5 w-3.5 text-destructive shrink-0" />
											{/if}
											<span class="text-muted-foreground">{$t('quickPlay.fields.artist')}:</span>
											<span class="font-medium">{song.artist}</span>
										</div>
										<div class="flex items-center gap-2">
											{#if titleCorrect}
												<Check class="h-3.5 w-3.5 text-green-500 shrink-0" />
											{:else}
												<X class="h-3.5 w-3.5 text-destructive shrink-0" />
											{/if}
											<span class="text-muted-foreground">{$t('quickPlay.fields.title')}:</span>
											<span class="font-medium">{song.title}</span>
										</div>
										<div class="flex items-center gap-2">
											<Music class="h-3.5 w-3.5 text-muted-foreground shrink-0" />
											<span class="text-muted-foreground">{song.album} ({song.year})</span>
										</div>
									</div>

									<a
										href={`https://open.spotify.com/track/${song.identifier}`}
										target="_blank"
										rel="noopener noreferrer"
										class="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground underline hover:text-foreground"
									>
										{$t('quickPlay.openInSpotify')}
										<ExternalLink class="h-3 w-3" />
									</a>
								</div>

								<Button onclick={loadNextSong} class="w-full">
									{$t('quickPlay.next')}
									<ArrowRight class="ml-2 h-4 w-4" />
								</Button>
							</div>
						{/if}
					{/if}
				</Card.Content>
			</Card.Root>
		</div>
	</main>

	<Footer />
</div>
