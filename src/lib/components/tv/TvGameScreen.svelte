<script lang="ts">
	import { t } from '$lib/i18n';
	import Logo from '$lib/components/brand/Logo.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import JoinQrCode from '$lib/components/host/JoinQrCode.svelte';
	import McOptions from '$lib/components/mc/McOptions.svelte';
	import McCountdown from '$lib/components/mc/McCountdown.svelte';
	import PauseOverlay from '$lib/components/live/PauseOverlay.svelte';
	import { MC_ANSWER_SECONDS, START_COUNTDOWN_SECONDS } from '$lib/components/mc/options';
	import StandingsBoard, { type StandingsEntry } from '$lib/components/live/StandingsBoard.svelte';
	import Podium, { type PodiumEntry } from '$lib/components/live/Podium.svelte';
	import { activeExtraKeys } from '$lib/utils/game-extras';
	import type { LiveGameTvView } from '$lib/types/tv';
	import { hostAudio } from '$lib/live/host-audio.svelte';
	import { CalendarDays, Music, Sparkles, Star, Trophy, Users, VolumeX } from '@lucide/svelte';

	interface Props {
		view: LiveGameTvView;
	}

	let { view }: Props = $props();

	const joinUrl = $derived(typeof window !== 'undefined' ? `${window.location.origin}/join/${view.code}` : '');
	const joinHost = $derived(typeof window !== 'undefined' ? `${window.location.host}/join` : 'quizlas.se/join');
	const isQuestionStage = $derived(view.phase === 'Question' || view.phase === 'Reveal');
	const revealed = $derived(view.phase === 'Reveal');
	const isFinalStart = $derived(view.finalRoundStartIndex !== null && view.currentIndex === view.finalRoundStartIndex);

	const tonight = $derived.by(() => {
		const keys = activeExtraKeys(view.extras, { phones: true, hasFinal: view.finalRoundStartIndex != null });
		return keys.length > 0 ? $t('extras.tonight', { values: { list: keys.map((k) => $t(k)).join(' · ') } }) : null;
	});

	const readyRules = $derived(
		view.mode === 'Party'
			? ['hostStart.rules.party1', 'hostStart.rules.party2', 'hostStart.rules.party3']
			: view.mode === 'Trivia'
				? ['hostStart.rules.trivia1', 'hostStart.rules.trivia2', 'hostStart.rules.trivia3']
				: ['hostStart.rules.classic1', 'hostStart.rules.classic2', 'hostStart.rules.classic3']
	);

	// The countdown follows the server's clock (when the question opened and how long it stays
	// open), so a TV that wakes up mid-question shows the same time as the phones and the song.
	const countdownSeconds = $derived(view.answerWindowSeconds ?? MC_ANSWER_SECONDS);

	// 3-2-1 before the first question, like on the host screen
	let readyCount = $state<number | null>(null);
	$effect(() => {
		if (view.phase !== 'Ready' || !view.countdownStarted) {
			readyCount = null;
			return;
		}
		const started = performance.now();
		readyCount = START_COUNTDOWN_SECONDS;
		const timer = setInterval(() => {
			readyCount = Math.max(1, START_COUNTDOWN_SECONDS - Math.floor((performance.now() - started) / 1000));
		}, 200);
		return () => clearInterval(timer);
	});

	const standingsEntries = $derived<StandingsEntry[]>(
		view.teamMode
			? view.teams.map((team) => ({
					key: `team:${team.name}`,
					name: team.name,
					score: team.score,
					rank: team.rank,
					previousRank: team.previousRank,
					lastPoints: team.lastQuestionPoints
				}))
			: view.players.map((p) => ({
					key: p.id,
					name: p.nickname,
					detail: p.team,
					score: p.score,
					rank: p.rank,
					previousRank: p.previousRank,
					lastPoints: p.lastQuestionPoints
				}))
	);

	const podium = $derived<PodiumEntry[]>(
		(view.teamMode
			? view.teams.slice(0, 3).map((team) => ({ key: team.name, name: team.name, score: team.score }))
			: view.players.slice(0, 3).map((p) => ({ key: p.id, name: p.nickname, score: p.score }))
		).map((entry, i) => ({ ...entry, place: i + 1 }))
	);

	// Players who were closest on the year question (shown at the reveal)
	const closestYear = $derived.by(() => {
		if (!revealed || view.correctYear === null) return null;
		const guesses = view.results.filter((r) => r.year !== null);
		if (guesses.length === 0) return null;
		const diff = Math.min(...guesses.map((r) => Math.abs((r.year ?? 0) - (view.correctYear ?? 0))));
		return { diff, names: guesses.filter((r) => Math.abs((r.year ?? 0) - (view.correctYear ?? 0)) === diff).map((r) => r.nickname) };
	});
</script>

{#if view.paused && view.phase !== 'Finished'}
	<PauseOverlay size="tv" resumeAt={view.resumeAt ?? null} />
{/if}

<div class="flex min-h-dvh flex-col bg-background text-foreground">
	<header class="flex items-center gap-4 border-b px-6 py-3 md:px-10">
		<span class="truncate text-xl font-semibold">{view.quizTitle}</span>
		{#if view.phase !== 'Lobby' && view.phase !== 'Finished'}
			<Badge variant="secondary" class="shrink-0 gap-1 text-base">
				<span class="font-mono tracking-widest">{view.code}</span>
			</Badge>
		{/if}
		{#if isQuestionStage && view.isFinalRound}
			<Badge class="shrink-0 px-3 py-1 text-base font-bold">{$t('extras.finalBadge')}</Badge>
		{/if}
		<Logo class="ml-auto h-8 w-auto shrink-0" />
	</header>

	<main class="flex flex-1 flex-col p-6 md:p-10">
		{#if view.phase === 'Lobby'}
			<div class="grid flex-1 items-center gap-10 lg:grid-cols-[auto_1fr]">
				<div class="flex flex-col items-center">
					<JoinQrCode url={joinUrl} class="size-64 md:size-80" alt={$t('tv.joinQrAlt')} />
				</div>
				<div class="space-y-6 text-center lg:text-left">
					<p class="text-[clamp(1.5rem,3vw,2.5rem)] text-muted-foreground">{$t('live.host.joinAt', { values: { url: joinHost } })}</p>
					<p class="font-mono text-[clamp(4rem,11vw,10rem)] font-extrabold leading-none tracking-[0.15em] text-primary">{view.code}</p>
					<p class="text-xl text-muted-foreground">{$t('live.host.orScan')}</p>
					{#if tonight}
						<p class="mx-auto flex w-fit items-center gap-2 rounded-full bg-primary/10 px-5 py-2 text-xl font-medium text-primary lg:mx-0">
							<Sparkles class="size-6" aria-hidden="true" />{tonight}
						</p>
					{/if}
					<div>
						<p class="mb-3 flex items-center justify-center gap-2 text-2xl font-semibold lg:justify-start">
							<Users class="size-7" aria-hidden="true" />
							{$t('live.host.playersJoined', { values: { count: view.players.length } })}
						</p>
						{#if view.players.length === 0}
							<p class="text-xl text-muted-foreground">{$t('live.host.waitingForPlayers')}</p>
						{:else}
							<ul class="flex flex-wrap justify-center gap-2 lg:justify-start">
								{#each view.players as p (p.id)}
									<li class="rounded-full bg-secondary px-4 py-1.5 text-xl">
										{p.nickname}{#if p.team}<span class="text-base text-muted-foreground"> · {p.team}</span>{/if}
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				</div>
			</div>
		{:else if view.phase === 'Ready'}
			{#if readyCount !== null}
				<div class="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="timer" aria-live="assertive">
					<p class="text-[clamp(1.5rem,3vw,2.5rem)] font-semibold text-muted-foreground">{$t('hostStart.countdownLabel')}</p>
					<p class="text-[clamp(9rem,24vw,18rem)] font-extrabold leading-none tabular-nums text-primary">{readyCount}</p>
				</div>
			{:else}
				<div class="flex flex-1 flex-col items-center justify-center gap-8 text-center">
					<Badge variant="outline" class="px-4 py-1 text-lg">{$t(`hostStart.mode.${view.mode}`)}</Badge>
					<h1 class="max-w-5xl text-[clamp(2.5rem,6vw,5.5rem)] font-extrabold leading-tight tracking-tight">{view.quizTitle}</h1>
					<p class="flex items-center gap-2 text-[clamp(1.25rem,2.5vw,2rem)] font-semibold">
						<Users class="size-8 text-primary" aria-hidden="true" />
						{$t('hostStart.playersReady', { values: { count: view.players.length } })}
					</p>
					<ul class="flex flex-col gap-3 text-[clamp(1.1rem,2vw,1.6rem)] text-muted-foreground sm:flex-row sm:gap-8">
						{#each readyRules as rule, i (rule)}
							<li class="flex items-center justify-center gap-2">
								<span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{i + 1}</span>{$t(rule)}
							</li>
						{/each}
					</ul>
					{#if tonight}
						<p class="flex w-fit items-center gap-2 rounded-full bg-primary/10 px-5 py-2 text-xl font-medium text-primary">
							<Sparkles class="size-6" aria-hidden="true" />{tonight}
						</p>
					{/if}
				</div>
			{/if}
		{:else if isQuestionStage}
			<div class="flex flex-1 flex-col gap-8">
				<div class="flex flex-wrap items-center gap-3 text-xl text-muted-foreground">
					<span class="font-semibold text-foreground">
						{$t('host.game.questionOf', { values: { current: view.currentIndex + 1, total: view.totalQuestions } })}
					</span>
					{#if view.sectionTitle}
						<span aria-hidden="true">·</span>
						<span>{view.sectionTitle}</span>
					{/if}
					{#if !revealed}
						<Badge variant="secondary" class="ml-auto text-lg">
							{$t('live.host.answeredCount', { values: { answered: view.answeredCount, total: view.players.length } })}
						</Badge>
					{/if}
				</div>

				{#if isFinalStart && view.phase === 'Question'}
					<p class="mx-auto rounded-full bg-primary px-6 py-2 text-[clamp(1.25rem,2.5vw,2rem)] font-extrabold text-primary-foreground">
						{$t('extras.finalIntro.title')}
					</p>
				{/if}

				<div class="flex flex-1 flex-col justify-center gap-8">
					{#if view.options}
						<div class="space-y-8">
							{#if view.prompt}
								<p class="flex items-center gap-4 text-[clamp(2.25rem,5.5vw,5rem)] font-extrabold leading-tight">
									<Music class="size-14 shrink-0 text-primary" aria-hidden="true" />
									{view.prompt === 'Title' ? $t('mc.whichSong') : $t('mc.whichArtist')}
								</p>
							{:else if view.questionText}
								<p class="text-[clamp(2rem,5vw,4.5rem)] font-extrabold leading-tight">{view.questionText}</p>
							{/if}
							{#if view.phase === 'Question' && view.currentQuestionId}
								<McCountdown
									questionKey={view.currentQuestionId}
									seconds={countdownSeconds}
									openedAt={view.questionOpenedAt}
									frozenSeconds={view.paused ? (view.pausedSecondsLeft ?? null) : null}
									size="lg"
								/>
								{#if hostAudio.failed}
									<p class="flex items-center justify-center gap-2 text-xl text-muted-foreground" role="status">
										<VolumeX class="size-6" aria-hidden="true" />{$t('mc.clipFailed')}
									</p>
								{/if}
							{/if}
							<McOptions options={view.options} size="tv" correct={revealed ? view.correctOption : null} counts={revealed ? view.optionCounts : null} />
							{#if revealed && view.songTitle}
								<p class="text-center text-2xl text-muted-foreground">
									<span class="font-semibold text-foreground">{view.songTitle}</span>
									{#if view.correctArtist}· {view.correctArtist}{/if}
								</p>
							{/if}
						</div>
					{:else if !revealed}
						<div class="space-y-8 text-center md:text-left">
							<div>
								<p class="text-lg font-semibold uppercase tracking-wider text-muted-foreground">{$t('live.host.artistLabel')}</p>
								<p class="text-[clamp(1.75rem,4vw,3.5rem)] font-bold leading-tight">{$t('host.game.artistQuestion')}</p>
							</div>
							{#if view.questionText}
								<div>
									<p class="text-lg font-semibold uppercase tracking-wider text-primary">{$t('live.host.questionLabel')}</p>
									<p class="text-[clamp(2rem,5vw,5rem)] font-extrabold leading-tight">{view.questionText}</p>
								</div>
							{/if}
							{#if view.hasYearStep}
								<p class="flex items-center justify-center gap-2 text-[clamp(1.5rem,3vw,2.5rem)] font-bold text-primary md:justify-start">
									<CalendarDays class="size-9" aria-hidden="true" />{$t('extras.yearPrompt')}
								</p>
							{/if}
						</div>
					{:else}
						<div class="space-y-8 text-center md:text-left">
							<div>
								<p class="text-lg font-semibold uppercase tracking-wider text-muted-foreground">{$t('live.host.revealedArtist')}</p>
								<p class="text-[clamp(2.25rem,5.5vw,5rem)] font-extrabold leading-tight text-primary">{view.correctArtist ?? '–'}</p>
							</div>
							{#if view.questionText}
								<div>
									<p class="text-[clamp(1.25rem,2.2vw,2rem)] font-medium text-muted-foreground">{view.questionText}</p>
									<p class="text-[clamp(2.75rem,7.5vw,7rem)] font-extrabold leading-none text-primary">{view.correctAnswer}</p>
								</div>
							{/if}
							{#if view.correctYear !== null}
								<div>
									<p class="text-lg font-semibold uppercase tracking-wider text-muted-foreground">{$t('extras.yearLabel')}</p>
									<p class="text-[clamp(2.25rem,5.5vw,5rem)] font-extrabold leading-none tabular-nums text-primary">{view.correctYear}</p>
									{#if closestYear}
										<p class="mt-2 text-2xl text-muted-foreground">
											{$t('extras.closest', { values: { names: closestYear.names.join(', ') } })}
											· {closestYear.diff === 0 ? $t('extras.yearResult.exact') : $t('extras.yearResult.off', { values: { diff: closestYear.diff } })}
										</p>
									{/if}
								</div>
							{/if}
							{#if view.songTitle}
								<p class="text-2xl text-muted-foreground"><span class="font-semibold text-foreground">{view.songTitle}</span></p>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		{:else if view.phase === 'Standings'}
			<div class="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-8">
				<h1 class="text-center text-[clamp(2.5rem,6vw,5rem)] font-extrabold">{$t('standings.title')}</h1>
				{#key view.currentIndex}
					<StandingsBoard entries={standingsEntries} label={view.teamMode ? $t('standings.teamsLabel') : $t('standings.playersLabel')} />
				{/key}
			</div>
		{:else if view.phase === 'Scoreboard'}
			<div class="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8">
				<h1 class="text-center text-[clamp(2.5rem,6vw,5rem)] font-extrabold">{$t('live.host.scoreboard')}</h1>
				{@render scoreboard()}
			</div>
		{:else if view.phase === 'Decisive' || view.phase === 'DecisiveReveal'}
			<div class="flex flex-1 flex-col gap-8">
				<Badge variant="outline" class="w-fit gap-1 px-4 py-1 text-lg">
					<Star class="size-5 text-primary" />
					{$t('host.decisive.subtitle')}
				</Badge>
				<div class="flex flex-1 flex-col justify-center gap-8">
					<p class="text-[clamp(2rem,5vw,5rem)] font-extrabold leading-tight">{view.decisiveQuestion}</p>
					{#if view.phase === 'DecisiveReveal' && view.decisiveAnswer}
						<p class="text-[clamp(2.75rem,7.5vw,7rem)] font-extrabold leading-none text-primary">{view.decisiveAnswer}</p>
					{/if}
				</div>
			</div>
		{:else if view.phase === 'Finished'}
			<div class="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8">
				<h1 class="flex items-center justify-center gap-3 text-[clamp(2.5rem,6vw,5rem)] font-extrabold">
					<Trophy class="size-14 text-primary" aria-hidden="true" />
					{$t('live.host.final')}
				</h1>
				{#if podium.length > 0}
					<Podium entries={podium} size="tv" label={view.teamMode ? $t('guestEnd.teamPodiumLabel') : $t('guestEnd.podiumLabel')} />
				{/if}
				{@render scoreboard()}
				{#if (view.roundNumber ?? 1) > 1}
					<section class="space-y-3" aria-labelledby="tv-evening-title">
						<h2 id="tv-evening-title" class="text-center text-[clamp(1.5rem,3vw,2.5rem)] font-bold">
							{$t('nextRound.eveningTitle', { values: { rounds: view.roundNumber }})}
						</h2>
						<ol class="space-y-2">
							{#each [...view.players].sort((a, b) => (b.eveningScore ?? b.score) - (a.eveningScore ?? a.score)).slice(0, 5) as p, i (p.id)}
								<li class="flex items-center justify-between gap-4 rounded-lg border px-5 py-2 text-[clamp(1.25rem,2.2vw,2rem)] font-semibold">
									<span class="truncate">{i + 1}. {p.nickname}</span>
									<span class="tabular-nums text-primary">{p.eveningScore ?? p.score}</span>
								</li>
							{/each}
						</ol>
					</section>
				{/if}
			</div>
		{/if}
	</main>
</div>

{#snippet scoreboard()}
	{#if view.teamMode}
		<ol class="grid gap-3 sm:grid-cols-2">
			{#each view.teams as team, i (team.name)}
				<li class="flex items-center justify-between rounded-xl border-2 p-4 text-[clamp(1.5rem,2.8vw,2.25rem)] font-bold {i === 0 ? 'border-primary bg-primary/10' : ''}">
					<span class="truncate">{i + 1}. {team.name}</span>
					<span class="tabular-nums text-primary">{team.score}</span>
				</li>
			{/each}
		</ol>
	{/if}
	<ol class="space-y-2">
		{#each view.players.slice(0, view.teamMode ? 5 : 10) as p, i (p.id)}
			<li class="flex items-center justify-between gap-4 rounded-lg bg-muted/50 px-5 py-2 text-[clamp(1.25rem,2.2vw,2rem)] {i === 0 ? 'font-extrabold' : 'font-semibold'}">
				<span class="truncate">{i + 1}. {p.nickname}{#if p.team}<span class="text-muted-foreground"> · {p.team}</span>{/if}</span>
				<span class="tabular-nums text-primary">{p.score}</span>
			</li>
		{/each}
	</ol>
{/snippet}
