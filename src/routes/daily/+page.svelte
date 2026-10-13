<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { page } from '$app/state';
	import { loginUrl } from '$lib/utils/redirect';
	import { translateError } from '$lib/utils/translate-error';
	import {
		getTodaysDaily,
		submitDailyGuess,
		getDailyStats,
		type DailyChallenge,
		type DailySongReveal,
		type DailyStats
	} from '$lib/api/daily';
	import {
		getPlayerKey,
		readLocalStats,
		recordLocalResult,
		currentLocalStreak,
		marksToSquares,
		SONG_COUNT,
		type LocalDailyStats
	} from '$lib/utils/daily-local';
	import { auth } from '$lib/stores/auth.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import {
		CalendarDays,
		Check,
		X,
		ArrowRight,
		AlertCircle,
		Loader2,
		ExternalLink,
		Share2,
		Flame,
		Music
	} from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import PreviewPlayer from '$lib/components/app/PreviewPlayer.svelte';
	import { SEO } from '$lib/components/seo';

	type Phase = 'loading' | 'error' | 'intro' | 'playing' | 'revealed' | 'done';

	const SHARE_URL = 'https://www.quizlas.se/daily';

	let { data } = $props();
	const shared = $derived(data.shared);

	let phase = $state<Phase>('loading');
	let loadError = $state<string | null>(null);
	let challenge = $state<DailyChallenge | null>(null);
	let playerKey = '';

	let artistInput = $state('');
	let titleInput = $state('');
	let submitting = $state(false);
	let lastReveal = $state<DailySongReveal | null>(null);

	let serverStats = $state<DailyStats | null>(null);
	let localStats = $state<LocalDailyStats | null>(null);

	let now = $state(Date.now());
	let clock: ReturnType<typeof setInterval> | undefined;

	const progress = $derived(challenge?.progress ?? null);
	const marks = $derived(progress?.marks ?? '_____');
	const answeredCount = $derived([...marks].filter((m) => m !== '_').length);
	const currentPosition = $derived(marks.indexOf('_') + 1); // 0 when all answered
	const currentSong = $derived(challenge?.songs.find((s) => s.position === currentPosition) ?? null);
	const squares = $derived(marksToSquares(marks));

	const stats = $derived.by(() => {
		if (serverStats) return serverStats;
		if (localStats && challenge) {
			return { ...localStats, currentStreak: currentLocalStreak(localStats, challenge.number) };
		}
		return null;
	});

	const msUntilNext = $derived(challenge ? new Date(challenge.nextChallengeAt).getTime() - now : 0);
	const countdown = $derived.by(() => {
		const total = Math.max(0, Math.floor(msUntilNext / 1000));
		const h = Math.floor(total / 3600);
		const m = Math.floor((total % 3600) / 60);
		const s = total % 60;
		return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
	});

	async function load() {
		phase = 'loading';
		loadError = null;
		const result = await getTodaysDaily(playerKey);
		if (!result.success) {
			loadError = translateError(result.error) || $t('daily.error.load');
			phase = 'error';
			return;
		}

		challenge = result.data;
		if (result.data.progress.completed) {
			await onCompleted();
			phase = 'done';
		} else {
			phase = 'intro';
		}
	}

	async function onCompleted() {
		if (!challenge) return;
		if (auth.isAuthenticated) {
			const result = await getDailyStats();
			if (result.success) serverStats = result.data;
		} else {
			localStats = recordLocalResult(challenge.number, challenge.progress.score);
		}
	}

	function startPlaying() {
		artistInput = '';
		titleInput = '';
		phase = 'playing';
	}

	async function submitAnswer(e?: SubmitEvent) {
		e?.preventDefault();
		if (!challenge || currentPosition === 0 || submitting) return;

		submitting = true;
		const result = await submitDailyGuess(playerKey, currentPosition, artistInput.trim(), titleInput.trim());
		submitting = false;

		if (!result.success) {
			toast.error($t('daily.error.guess'), { description: translateError(result.error) });
			return;
		}

		lastReveal = result.data.reveal;
		challenge = { ...challenge, progress: result.data.progress };
		phase = 'revealed';
		if (result.data.progress.completed) {
			await onCompleted();
		}
	}

	function next() {
		if (progress?.completed) {
			phase = 'done';
		} else {
			startPlaying();
		}
	}

	async function share() {
		if (!challenge || !progress) return;
		const text = $t('daily.shareText', {
			values: { number: challenge.number, squares, score: progress.score, total: SONG_COUNT }
		});
		// The link carries the result so link previews on social media show the player's squares.
		const url = `${SHARE_URL}?n=${challenge.number}&r=${marks}`;

		if (navigator.share) {
			try {
				await navigator.share({ text, url });
				return;
			} catch {
				// Cancelled or not allowed - fall back to the clipboard.
			}
		}

		try {
			await navigator.clipboard.writeText(`${text}\n${url}`);
			toast.success($t('daily.copied'));
		} catch {
			toast.error($t('daily.error.guess'));
		}
	}

	function markClass(mark: string): string {
		switch (mark) {
			case 'B':
				return 'bg-primary text-primary-foreground border-primary';
			case 'A':
			case 'T':
				return 'bg-amber-400 text-amber-950 border-amber-400';
			case 'N':
				return 'bg-destructive text-white border-destructive';
			default:
				return 'bg-muted text-muted-foreground border-border';
		}
	}

	function markLabel(mark: string): string {
		if (mark === 'B') return $t('daily.result.both');
		if (mark === 'A' || mark === 'T') return $t('daily.result.partial');
		if (mark === 'N') return $t('daily.result.none');
		return '';
	}

	onMount(() => {
		playerKey = getPlayerKey();
		clock = setInterval(() => (now = Date.now()), 1000);
		load();
	});

	onDestroy(() => clearInterval(clock));
</script>

<SEO
	title={shared
		? $t('daily.shared.title', { values: { score: shared.score, total: SONG_COUNT, number: shared.number } })
		: challenge
			? $t('daily.pageTitle', { values: { number: challenge.number } })
			: $t('daily.seoTitle')}
	description={shared ? $t('daily.shared.description') : $t('daily.seoDescription')}
	url="/daily"
	image={shared
		? `/og?type=daily&marks=${shared.marks}&title=${encodeURIComponent($t('daily.shared.ogTitle', { values: { score: shared.score, total: SONG_COUNT, number: shared.number } }))}&description=${encodeURIComponent($t('daily.shared.description'))}`
		: `/og?type=daily&title=${encodeURIComponent($t('daily.title'))}&description=${encodeURIComponent($t('daily.subtitle'))}`}
/>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container max-w-2xl py-8">
			<div class="mb-6 text-center">
				<div class="mb-2 flex items-center justify-center gap-2 text-primary">
					<CalendarDays class="h-5 w-5" aria-hidden="true" />
					{#if challenge}
						<span class="text-sm font-semibold">{$t('daily.number', { values: { number: challenge.number } })}</span>
					{/if}
				</div>
				<h1 class="text-3xl font-bold tracking-tight md:text-4xl">{$t('daily.title')}</h1>
				<p class="mt-2 text-muted-foreground">{$t('daily.subtitle')}</p>
			</div>

			{#if shared}
				<div class="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center text-sm" role="status">
					<p class="font-medium">
						{$t('daily.shared.banner', { values: { score: shared.score, total: SONG_COUNT, number: shared.number } })}
					</p>
					{#if challenge && challenge.number !== shared.number}
						<p class="mt-1 text-muted-foreground">
							{$t('daily.shared.olderDay', { values: { number: challenge.number } })}
						</p>
					{/if}
				</div>
			{/if}

			<!-- One square per song; filled in as songs are answered. -->
			{#if challenge}
				<ol class="mb-6 flex items-center justify-center gap-2" aria-label={$t('daily.summary.title')}>
					{#each [...marks] as mark, i}
						<li
							class="flex h-10 w-10 items-center justify-center rounded-md border-2 text-sm font-bold transition-colors {markClass(mark)} {i + 1 === currentPosition && (phase === 'playing' || phase === 'intro') ? 'ring-2 ring-ring ring-offset-2 ring-offset-background' : ''}"
							aria-label="{$t('daily.songOf', { values: { current: i + 1, total: SONG_COUNT } })}{mark !== '_' ? `: ${markLabel(mark)}` : ''}"
						>
							{#if mark === 'B'}
								<Check class="h-5 w-5" aria-hidden="true" />
							{:else if mark === 'N'}
								<X class="h-5 w-5" aria-hidden="true" />
							{:else}
								{i + 1}
							{/if}
						</li>
					{/each}
				</ol>
			{/if}

			<Card.Root>
				<Card.Content class="pt-6">
					{#if phase === 'loading'}
						<div class="flex flex-col items-center gap-3 py-12" role="status">
							<Loader2 class="h-8 w-8 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />
							<p class="text-sm text-muted-foreground">{$t('daily.loading')}</p>
						</div>
					{:else if phase === 'error'}
						<div class="flex flex-col items-center gap-3 py-12 text-center" role="alert">
							<AlertCircle class="h-12 w-12 text-destructive" aria-hidden="true" />
							<p class="text-sm text-muted-foreground">{loadError}</p>
							<Button onclick={load} variant="outline">{$t('common.tryAgain')}</Button>
						</div>
					{:else if phase === 'intro'}
						<div class="space-y-5">
							<div>
								<h2 class="mb-3 font-semibold">{$t('daily.howTo.title')}</h2>
								<ol class="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
									<li>{$t('daily.howTo.step1')}</li>
									<li>{$t('daily.howTo.step2')}</li>
									<li>{$t('daily.howTo.step3')}</li>
								</ol>
								<p class="mt-3 text-xs text-muted-foreground">{$t('daily.howTo.final')}</p>
							</div>
							<Button size="lg" class="h-12 w-full" onclick={startPlaying}>
								{answeredCount > 0 ? $t('daily.continue') : $t('daily.start')}
								<ArrowRight class="ml-2 h-4 w-4" aria-hidden="true" />
							</Button>
						</div>
					{:else if phase === 'playing' && currentSong}
						<p class="mb-4 text-center text-sm font-medium text-muted-foreground">
							{$t('daily.songOf', { values: { current: currentPosition, total: SONG_COUNT } })}
						</p>

						<div class="mb-6">
							{#if currentSong.previewUrl}
								{#key currentPosition}
									<PreviewPlayer
										previewUrl={currentSong.previewUrl}
										compact={true}
										hideTrackInfo={true}
										hideSpotifyLink={true}
									/>
								{/key}
							{:else}
								<p class="flex items-center gap-2 text-sm text-muted-foreground">
									<Music class="h-4 w-4" aria-hidden="true" />
									{$t('daily.noPreview')}
								</p>
							{/if}
						</div>

						<form onsubmit={submitAnswer} class="space-y-4">
							<div class="space-y-2">
								<Label for="daily-artist">{$t('daily.fields.artist')}</Label>
								<Input
									id="daily-artist"
									type="text"
									maxlength={200}
									autocomplete="off"
									autocorrect="off"
									autocapitalize="off"
									spellcheck="false"
									bind:value={artistInput}
									placeholder={$t('daily.placeholders.artist')}
								/>
							</div>
							<div class="space-y-2">
								<Label for="daily-title">{$t('daily.fields.title')}</Label>
								<Input
									id="daily-title"
									type="text"
									maxlength={200}
									autocomplete="off"
									autocorrect="off"
									autocapitalize="off"
									spellcheck="false"
									bind:value={titleInput}
									placeholder={$t('daily.placeholders.title')}
								/>
							</div>
							<Button
								type="submit"
								size="lg"
								class="h-12 w-full"
								variant={!artistInput.trim() && !titleInput.trim() ? 'outline' : 'default'}
								disabled={submitting}
							>
								{#if submitting}
									<Loader2 class="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
									{$t('daily.submitting')}
								{:else if !artistInput.trim() && !titleInput.trim()}
									{$t('daily.skip')}
								{:else}
									{$t('daily.submit')}
								{/if}
							</Button>
						</form>
					{:else if phase === 'revealed' && lastReveal}
						<div class="space-y-4" aria-live="polite">
							<div class="rounded-lg border p-4">
								<div class="mb-3 flex items-center gap-2">
									<span class="flex h-7 w-7 items-center justify-center rounded-md border-2 {markClass(lastReveal.mark)}" aria-hidden="true">
										{#if lastReveal.mark === 'B'}<Check class="h-4 w-4" />{:else if lastReveal.mark === 'N'}<X class="h-4 w-4" />{:else}½{/if}
									</span>
									<span class="font-semibold">{markLabel(lastReveal.mark)}</span>
								</div>
								<dl class="space-y-1.5 text-sm">
									<div class="flex items-center gap-2">
										{#if lastReveal.artistCorrect}
											<Check class="h-4 w-4 shrink-0 text-primary" aria-label={$t('daily.correct')} />
										{:else}
											<X class="h-4 w-4 shrink-0 text-destructive" aria-label={$t('daily.incorrect')} />
										{/if}
										<dt class="text-muted-foreground">{$t('daily.fields.artist')}:</dt>
										<dd class="font-medium">{lastReveal.artist}</dd>
									</div>
									<div class="flex items-center gap-2">
										{#if lastReveal.titleCorrect}
											<Check class="h-4 w-4 shrink-0 text-primary" aria-label={$t('daily.correct')} />
										{:else}
											<X class="h-4 w-4 shrink-0 text-destructive" aria-label={$t('daily.incorrect')} />
										{/if}
										<dt class="text-muted-foreground">{$t('daily.fields.title')}:</dt>
										<dd class="font-medium">{lastReveal.title}</dd>
									</div>
								</dl>
								<p class="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
									<Music class="h-4 w-4 shrink-0" aria-hidden="true" />
									{lastReveal.album}{lastReveal.year ? ` (${lastReveal.year})` : ''}
								</p>
								{#if lastReveal.spotifyTrackId}
									<a
										href={`https://open.spotify.com/track/${lastReveal.spotifyTrackId}`}
										target="_blank"
										rel="noopener noreferrer"
										class="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground underline hover:text-foreground"
									>
										{$t('daily.openInSpotify')}
										<ExternalLink class="h-3 w-3" aria-hidden="true" />
									</a>
								{/if}
							</div>

							<Button size="lg" class="h-12 w-full" onclick={next}>
								{progress?.completed ? $t('daily.seeResult') : $t('daily.next')}
								<ArrowRight class="ml-2 h-4 w-4" aria-hidden="true" />
							</Button>
						</div>
					{:else if phase === 'done' && challenge && progress}
						<div class="space-y-6 text-center">
							<div>
								<h2 class="text-xl font-bold">{$t('daily.summary.title')}</h2>
								<p class="mt-1 text-4xl" aria-hidden="true">{squares}</p>
								<p class="mt-2 text-lg font-semibold">
									{$t('daily.summary.score', { values: { score: progress.score, total: SONG_COUNT } })}
								</p>
							</div>

							<Button size="lg" class="h-12 w-full gap-2" onclick={share}>
								<Share2 class="h-4 w-4" aria-hidden="true" />
								{$t('daily.share')}
							</Button>

							<p class="text-sm text-muted-foreground" aria-live="off">
								{msUntilNext > 0 ? $t('daily.nextIn', { values: { time: countdown } }) : $t('daily.nextAvailable')}
							</p>

							<!-- Song list with answers -->
							<ul class="space-y-2 text-left">
								{#each progress.reveals as reveal (reveal.position)}
									<li class="flex items-center gap-3 rounded-md border p-2 text-sm">
										<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 {markClass(reveal.mark)}" aria-label={markLabel(reveal.mark)}>
											{reveal.position}
										</span>
										<span class="min-w-0 flex-1 truncate">
											<span class="font-medium">{reveal.title}</span>
											<span class="text-muted-foreground"> – {reveal.artist}</span>
										</span>
										{#if reveal.spotifyTrackId}
											<a
												href={`https://open.spotify.com/track/${reveal.spotifyTrackId}`}
												target="_blank"
												rel="noopener noreferrer"
												class="shrink-0 text-muted-foreground hover:text-foreground"
												aria-label="{$t('daily.openInSpotify')}: {reveal.title}"
											>
												<ExternalLink class="h-4 w-4" aria-hidden="true" />
											</a>
										{/if}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</Card.Content>
			</Card.Root>

			{#if phase === 'done' && stats}
				<Card.Root class="mt-6">
					<Card.Header>
						<Card.Title class="text-lg">{$t('daily.stats.title')}</Card.Title>
					</Card.Header>
					<Card.Content class="space-y-5">
						<dl class="grid grid-cols-3 gap-3 text-center">
							<div>
								<dt class="text-xs text-muted-foreground">{$t('daily.stats.played')}</dt>
								<dd class="text-2xl font-bold tabular-nums">{stats.played}</dd>
							</div>
							<div>
								<dt class="text-xs text-muted-foreground">{$t('daily.stats.streak')}</dt>
								<dd class="flex items-center justify-center gap-1 text-2xl font-bold tabular-nums">
									<Flame class="h-5 w-5 text-primary" aria-hidden="true" />{stats.currentStreak}
								</dd>
							</div>
							<div>
								<dt class="text-xs text-muted-foreground">{$t('daily.stats.maxStreak')}</dt>
								<dd class="text-2xl font-bold tabular-nums">{stats.maxStreak}</dd>
							</div>
						</dl>

						<div>
							<h3 class="mb-2 text-sm font-medium">{$t('daily.stats.distribution')}</h3>
							{#each stats.distribution as count, score}
								{@const max = Math.max(1, ...stats.distribution)}
								<div class="mb-1 flex items-center gap-2 text-sm">
									<span class="w-4 text-right tabular-nums text-muted-foreground">{score}</span>
									<div class="h-5 flex-1 rounded bg-muted">
										<div
											class="flex h-5 items-center justify-end rounded px-1.5 text-xs font-semibold {score === progress?.score ? 'bg-primary text-primary-foreground' : 'bg-muted-foreground/30'}"
											style="width: {Math.max(8, (count / max) * 100)}%"
										>
											{count}
										</div>
									</div>
								</div>
							{/each}
						</div>

						{#if !auth.isAuthenticated}
							<p class="text-xs text-muted-foreground">
								{$t('daily.stats.localNotice')}
								<a href={loginUrl("/daily")} class="font-medium text-primary underline">{$t('daily.stats.loginToSave')}</a>
							</p>
						{/if}
					</Card.Content>
				</Card.Root>
			{/if}

			{#if phase === 'done' || phase === 'intro'}
				<div class="mt-6 flex justify-center">
					<Badge variant="outline" class="gap-1">
						<a href="/quick-play" class="hover:text-primary">{$t('nav.quickPlay')}</a>
					</Badge>
				</div>
			{/if}
		</div>
	</main>

	<Footer />
</div>
