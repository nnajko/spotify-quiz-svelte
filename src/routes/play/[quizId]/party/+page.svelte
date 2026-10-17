<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { getPartyRound } from '$lib/api/party';
	import { translateError } from '$lib/utils/translate-error';
	import { trackFunnel, trackQuizStart } from '$lib/analytics';
	import { choicePoints, CHOICE_POINTS, CHOICE_MAX_SPEED_BONUS } from '$lib/utils/solo-scoring';
	import type { PartyRound } from '$lib/types/api';
	import { SEO } from '$lib/components/seo';
	import ErrorState from '$lib/components/app/ErrorState.svelte';
	import CreateOwnCard from '$lib/components/play/CreateOwnCard.svelte';
	import PreviewPlayer from '$lib/components/app/PreviewPlayer.svelte';
	import McOptions from '$lib/components/mc/McOptions.svelte';
	import McCountdown from '$lib/components/mc/McCountdown.svelte';
	import { PARTY_ANSWER_SECONDS } from '$lib/components/mc/options';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Progress } from '$lib/components/ui/progress';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { ChevronRight, Music, PartyPopper, Play, RotateCcw, Tv } from '@lucide/svelte';

	const quizId = $derived(page.params.quizId ?? '');

	let round = $state<PartyRound | null>(null);
	let loadError = $state<string | null>(null);
	let isLoading = $state(true);

	let stage = $state<'intro' | 'playing' | 'done'>('intro');
	let index = $state(0);
	let chosen = $state<number | null>(null);
	let shownAt = 0;
	let lastPoints = $state(0);
	let score = $state(0);
	let correctCount = $state(0);

	const current = $derived(round?.questions[index] ?? null);
	const total = $derived(round?.questions.length ?? 0);
	const finalSection = $derived.by(() => {
		const sections = [...new Set(round?.questions.map((q) => q.sectionIndex) ?? [])];
		return sections.length >= 2 ? sections[sections.length - 1] : null;
	});
	const isFinal = $derived(current !== null && finalSection !== null && current.sectionIndex === finalSection);
	const maxScore = $derived(
		(round?.questions ?? []).reduce(
			(sum, q) => sum + (CHOICE_POINTS + CHOICE_MAX_SPEED_BONUS) * (finalSection !== null && q.sectionIndex === finalSection ? 2 : 1),
			0
		)
	);

	/**
	 * "Spela en till": a fresh library party with the same decade and length. Library parties are
	 * titled "Party – 80-tal" / "Party – blandat"; anything else (a playlist party) uses all decades.
	 */
	const anotherPartyHref = $derived.by(() => {
		const params = new URLSearchParams({ start: '1', solo: '1' });
		const yy = round?.title.match(/^Party – (\d{2})-tal$/)?.[1];
		if (yy) params.set('decade', String(Number(yy) >= 30 ? 1900 + Number(yy) : 2000 + Number(yy)));
		params.set('length', total >= 25 ? 'Long' : total <= 10 ? 'Short' : 'Medium');
		return `/party?${params}`;
	});

	onMount(async () => {
		const result = await getPartyRound(quizId);
		if (result.success) {
			round = result.data;
		} else {
			loadError = translateError(result.error);
		}
		isLoading = false;
	});

	function start() {
		index = 0;
		score = 0;
		correctCount = 0;
		chosen = null;
		stage = 'playing';
		shownAt = performance.now();
		trackQuizStart(quizId, 'solo');
		trackFunnel('play_solo', { mode: 'Party' });
	}

	function choose(option: number) {
		if (!current || chosen !== null) return;
		chosen = option;
		const correct = option === current.correctIndex;
		lastPoints = choicePoints(correct, (performance.now() - shownAt) / 1000, isFinal);
		score += lastPoints;
		correctCount += correct ? 1 : 0;
	}

	function next() {
		if (index + 1 >= total) {
			stage = 'done';
			return;
		}
		index += 1;
		chosen = null;
		shownAt = performance.now();
	}
</script>

<SEO title={round ? $t('mc.solo.partyPageTitle', { values: { title: round.title } }) : $t('mc.solo.partyTitle')} description={$t('mc.solo.partyDescription')} noindex />

<main id="main-content" class="container max-w-2xl py-8">
	{#if isLoading}
		<Skeleton class="h-80 w-full rounded-xl" />
	{:else if loadError || !round}
		<ErrorState title={$t('mc.solo.partyUnavailable')} message={loadError} />
	{:else if stage === 'intro'}
		<Card.Root>
			<Card.Header class="text-center">
				<div class="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-primary/15">
					<PartyPopper class="size-8 text-primary" aria-hidden="true" />
				</div>
				<Card.Title class="text-2xl">{round.title}</Card.Title>
				<Card.Description class="text-base">{$t('mc.solo.partyIntro')}</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="text-center text-sm text-muted-foreground">{$t('ux.quizPage.songs', { values: { count: total } })}</p>
			</Card.Content>
			<Card.Footer class="flex-col items-center gap-3">
				<Button size="lg" onclick={start}>
					<Play class="mr-2 size-5" aria-hidden="true" />
					{$t('mc.solo.startParty')}
				</Button>
				<Button variant="link" size="sm" href="/host/{quizId}">
					<Tv class="mr-1 size-4" aria-hidden="true" />{$t('mc.solo.partyOnTv')}
				</Button>
			</Card.Footer>
		</Card.Root>
	{:else if stage === 'playing' && current}
		<div class="mb-4 space-y-2">
			<div class="flex items-center justify-between text-sm text-muted-foreground">
				<span>{$t('play.game.questionOf', { values: { current: index + 1, total } })}</span>
				<span class="font-semibold tabular-nums text-foreground">{$t('mc.solo.score', { values: { score } })}</span>
			</div>
			<Progress value={((index + (chosen !== null ? 1 : 0)) / total) * 100} class="h-2" aria-label={$t('play.game.questionOf', { values: { current: index + 1, total } })} />
		</div>
		<Card.Root>
			<Card.Content class="space-y-5 pt-6">
				<div class="flex flex-wrap items-center gap-2">
					<Badge variant="outline">{current.sectionTitle}</Badge>
					{#if isFinal}<Badge class="font-bold">{$t('extras.finalBadge')}</Badge>{/if}
				</div>
				<PreviewPlayer previewUrl={current.previewUrl} spotifyTrackId={current.spotifyId ?? undefined} compact hideSpotifyLink={chosen === null} />
				<p class="flex items-center gap-2 text-2xl font-bold">
					<Music class="size-6 text-primary" aria-hidden="true" />
					{current.prompt === 'Title' ? $t('mc.whichSong') : $t('mc.whichArtist')}
				</p>
				{#if chosen === null}
					<McCountdown questionKey={current.questionId} seconds={PARTY_ANSWER_SECONDS} />
				{/if}
				<McOptions options={current.options} selected={chosen} correct={chosen !== null ? current.correctIndex : null} onSelect={choose} />
				{#if chosen !== null}
					<div class="space-y-3 text-center" aria-live="polite">
						<p class="text-3xl font-extrabold tabular-nums {lastPoints > 0 ? 'text-primary' : 'text-muted-foreground'}">
							{lastPoints > 0 ? $t('mc.solo.plusPoints', { values: { points: lastPoints } }) : $t('mc.solo.noPoints')}
						</p>
						<p class="text-muted-foreground">
							{$t('mc.songWas', { values: { title: current.songTitle, artist: current.artist } })}
						</p>
						<Button class="w-full" onclick={next}>
							{index + 1 >= total ? $t('mc.solo.seeResult') : $t('play.game.nextQuestion')}
							<ChevronRight class="ml-2 size-4" aria-hidden="true" />
						</Button>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>
	{:else if stage === 'done'}
		<Card.Root class="text-center">
			<Card.Header>
				<div class="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-primary/15">
					<PartyPopper class="size-8 text-primary" aria-hidden="true" />
				</div>
				<Card.Title class="text-3xl">{$t('mc.solo.score', { values: { score } })}</Card.Title>
				<Card.Description class="text-base">
					{$t('mc.solo.summary', { values: { correct: correctCount, total, max: maxScore } })}
				</Card.Description>
			</Card.Header>
			<Card.Footer class="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
				<Button href={anotherPartyHref} onclick={() => trackFunnel('play_pick', { source: 'next', kind: 'Party' })}>
					<Play class="mr-2 size-4" aria-hidden="true" />{$t('nextQuiz.anotherParty')}
				</Button>
				<Button variant="outline" onclick={start}>
					<RotateCcw class="mr-2 size-4" aria-hidden="true" />{$t('mc.solo.playAgain')}
				</Button>
				<Button variant="outline" href="/host/{quizId}">
					<Tv class="mr-2 size-4" aria-hidden="true" />{$t('mc.solo.partyOnTv')}
				</Button>
				<Button variant="ghost" href="/party">{$t('mc.solo.ownParty')}</Button>
			</Card.Footer>
		</Card.Root>
		<CreateOwnCard source="solo" class="mt-6" />
	{/if}
</main>
