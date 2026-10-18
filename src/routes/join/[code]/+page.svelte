<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { markGamePlayed } from '$lib/utils/install';
	import { page } from '$app/state';
	import { HubConnectionState, type HubConnection } from '@microsoft/signalr';
	import { t } from '$lib/i18n';
	import { getLiveGameInfo } from '$lib/api/live-games';
	import {
		createGameConnection,
		ensureStarted,
		hubErrorKey,
		normalizeJoinCode
	} from '$lib/live/game-connection';
	import type { LiveGameInfo, LiveGameJoinResult, LiveGamePlayerView } from '$lib/types/live-game';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { CheckCircle2, XCircle, Music, Trophy, WifiOff, Hourglass, Users, Compass, Sparkles, CalendarDays, ArrowUp, ArrowDown } from '@lucide/svelte';
	import YearSlider from '$lib/components/live/YearSlider.svelte';
	import PointsBreakdown from '$lib/components/live/PointsBreakdown.svelte';
	import { activeExtraKeys } from '$lib/utils/game-extras';
	import Podium, { type PodiumEntry } from '$lib/components/live/Podium.svelte';
	import ShareResultButton from '$lib/components/live/ShareResultButton.svelte';
	import CreatorCta from '$lib/components/live/CreatorCta.svelte';
	import { trackFunnel } from '$lib/analytics';
	import type { GameResult } from '$lib/utils/game-result';
	import { connectionActionOnVisible } from '$lib/live/away-time';
	import McOptions from '$lib/components/mc/McOptions.svelte';
	import McCountdown from '$lib/components/mc/McCountdown.svelte';
	import PauseOverlay from '$lib/components/live/PauseOverlay.svelte';
	import { MC_ANSWER_SECONDS, START_COUNTDOWN_SECONDS } from '$lib/components/mc/options';
	import { syncServerClock } from '$lib/live/server-clock';

	type Screen = 'loading' | 'join' | 'game' | 'kicked' | 'notFound';
	interface StoredPlayer {
		playerId: string;
		playerKey: string;
		/** When it was saved; identities older than a game's lifetime are ignored. */
		savedAt?: number;
	}

	// Kept in localStorage so a player who closes the browser or reloads rejoins with their score.
	// Live games live at most a few hours, so older identities are dropped.
	const PLAYER_TTL_MS = 12 * 60 * 60 * 1000;
	const LAST_NICKNAME_KEY = 'quizlas_last_nickname';

	const code = $derived(normalizeJoinCode(page.params.code ?? ''));
	const storageKey = $derived(`live_player_${code}`);

	let screen = $state<Screen>('loading');
	let info = $state<LiveGameInfo | null>(null);
	let view = $state<LiveGamePlayerView | null>(null);

	// Every view carries the server's clock, so the countdown matches the TV and the song
	$effect(() => {
		syncServerClock(view?.serverNow);
	});
	let connectionState = $state<'connected' | 'reconnecting' | 'disconnected'>('connected');
	let formError = $state<string | null>(null);
	let isBusy = $state(false);

	let nickname = $state('');
	let team = $state<string | null>(null);
	let artist = $state('');
	let answer = $state('');
	let decisive = $state('');
	let year = $state<number | null>(null);
	let actionError = $state<string | null>(null);

	let connection: HubConnection | null = null;

	// Clear the answer fields whenever a new question opens
	let lastQuestionKey = '';
	$effect(() => {
		const key = view ? `${view.phase}:${view.currentIndex}` : '';
		if (key !== lastQuestionKey) {
			lastQuestionKey = key;
			if (view?.phase === 'Question') {
				artist = '';
				answer = '';
				year = null;
			}
			timeUp = false;
			actionError = null;
		}
	});

	/** The countdown reached zero: lock the buttons right away (the server reveals shortly). */
	let timeUp = $state(false);

	/** 3-2-1 before the first question, started when the host starts it (the server opens question 1). */
	let readyCount = $state<number | null>(null);
	$effect(() => {
		if (view?.phase !== 'Ready' || !view.countdownStarted) {
			readyCount = null;
			return;
		}
		const started = performance.now();
		readyCount = START_COUNTDOWN_SECONDS;
		const timer = setInterval(() => {
			readyCount = Math.max(1, START_COUNTDOWN_SECONDS - Math.floor((performance.now() - started) / 1000));
		}, 100);
		return () => clearInterval(timer);
	});

	/** "I kväll: Gissa året · Snabbhetsbonus · …" for the join and lobby screens. */
	function tonightLine(extras: LiveGamePlayerView['extras'] | undefined): string | null {
		const keys = activeExtraKeys(extras);
		return keys.length > 0 ? $t('extras.tonight', { values: { list: keys.map((k) => $t(k)).join(' · ') } }) : null;
	}

	const hasAnyInput = $derived(artist.trim() !== '' || answer.trim() !== '' || year !== null);

	// ── End of game ──
	const teamMode = $derived((view?.teams.length ?? 0) > 0);
	const myTeam = $derived(view?.team ? (view.teams.find((team) => team.name === view?.team) ?? null) : null);
	const myTeamPlace = $derived(
		view && myTeam ? 1 + view.teams.filter((team) => team.score > myTeam.score).length : null
	);
	/** The place that matters for this player: their team's in team mode, otherwise their own. */
	const headlinePlace = $derived(teamMode ? myTeamPlace : (view?.rank ?? null));

	const playerPodium = $derived.by<PodiumEntry[]>(() => {
		return (view?.leaderboard.slice(0, 3) ?? []).map((entry, i) => ({
			key: entry.nickname,
			name: entry.nickname,
			score: entry.score,
			place: i + 1,
			highlight: entry.nickname === view?.nickname
		}));
	});

	const teamPodium = $derived.by<PodiumEntry[]>(() => {
		return (view?.teams.slice(0, 3) ?? []).map((team, i) => ({
			key: team.name,
			name: team.name,
			score: team.score,
			place: i + 1,
			highlight: team.name === view?.team
		}));
	});

	const shareResult = $derived.by<GameResult | null>(() => {
		if (!view) return null;
		if (teamMode && myTeam && myTeamPlace !== null) {
			return { kind: 't', place: myTeamPlace, total: view.teams.length, score: myTeam.score, quizId: view.publicQuizId };
		}
		return { kind: 'p', place: view.rank, total: view.playerCount, score: view.score, quizId: view.publicQuizId };
	});

	const shareText = $derived(
		$t(shareResult?.kind === 't' ? 'guestEnd.share.team' : 'guestEnd.share.player', {
			values: { place: shareResult?.place ?? 1, total: shareResult?.total ?? 1 }
		})
	);

	let endTracked = false;
	$effect(() => {
		if (view?.phase === 'Finished' && !endTracked) {
			endTracked = true;
			trackFunnel('guest_end_view', { place: view.rank, players: view.playerCount, team_mode: teamMode });
			markGamePlayed();
		}
	});

	function readStored(): StoredPlayer | null {
		try {
			// sessionStorage: identities saved before players were kept across browser restarts
			const raw = localStorage.getItem(storageKey) ?? sessionStorage.getItem(storageKey);
			if (!raw) return null;
			const stored = JSON.parse(raw) as StoredPlayer;
			if (!stored.playerId || !stored.playerKey) return null;
			if (stored.savedAt && Date.now() - stored.savedAt > PLAYER_TTL_MS) {
				writeStored(null);
				return null;
			}
			return stored;
		} catch {
			return null;
		}
	}

	function writeStored(value: StoredPlayer | null) {
		try {
			sessionStorage.removeItem(storageKey);
			if (value) localStorage.setItem(storageKey, JSON.stringify({ ...value, savedAt: Date.now() }));
			else localStorage.removeItem(storageKey);
		} catch {
			// Private mode - reconnect after reload just won't work
		}
	}

	function rememberNickname(name: string) {
		try {
			localStorage.setItem(LAST_NICKNAME_KEY, name);
		} catch {
			// Not essential
		}
	}

	function lastNickname(): string {
		try {
			return localStorage.getItem(LAST_NICKNAME_KEY) ?? '';
		} catch {
			return '';
		}
	}

	function getConnection(): HubConnection {
		if (connection) return connection;
		connection = createGameConnection();
		connection.on('PlayerState', (state: LiveGamePlayerView) => {
			view = state;
		});
		connection.on('Kicked', () => {
			writeStored(null);
			screen = 'kicked';
			connection?.stop();
		});
		connection.onreconnecting(() => (connectionState = 'reconnecting'));
		connection.onreconnected(async () => {
			connectionState = 'connected';
			await rejoin();
		});
		connection.onclose(() => {
			if (screen === 'game') connectionState = 'disconnected';
		});
		return connection;
	}

	async function rejoin(): Promise<boolean> {
		const stored = readStored();
		if (!stored) return false;
		try {
			const conn = getConnection();
			await ensureStarted(conn);
			view = await conn.invoke<LiveGamePlayerView>('Rejoin', code, stored.playerId, stored.playerKey);
			connectionState = 'connected';
			screen = 'game';
			return true;
		} catch (error) {
			if (hubErrorKey(error) !== 'live.errors.connectionFailed') {
				// Game gone or player removed - start over
				writeStored(null);
			}
			return false;
		}
	}

	async function load() {
		screen = 'loading';
		const result = await getLiveGameInfo(code);
		if (!result.success) {
			screen = 'notFound';
			return;
		}
		info = result.data;
		if (await rejoin()) return;
		team = info.teams[0] ?? null;
		if (!nickname) nickname = lastNickname();
		screen = 'join';
	}

	async function join(event: SubmitEvent) {
		event.preventDefault();
		formError = null;
		const name = nickname.trim();
		if (name.length === 0 || name.length > 20) {
			formError = $t('live.errors.invalidNickname');
			return;
		}
		isBusy = true;
		try {
			const conn = getConnection();
			await ensureStarted(conn);
			const result = await conn.invoke<LiveGameJoinResult>('Join', code, name, team);
			writeStored({ playerId: result.playerId, playerKey: result.playerKey });
			rememberNickname(name);
			view = result.view;
			connectionState = 'connected';
			screen = 'game';
		} catch (error) {
			formError = $t(hubErrorKey(error));
		} finally {
			isBusy = false;
		}
	}

	async function submitAnswer(skip = false) {
		if (!connection) return;
		isBusy = true;
		actionError = null;
		try {
			await connection.invoke(
				'SubmitAnswerWithYear',
				skip ? '' : artist.trim(),
				skip ? '' : answer.trim(),
				skip || !view?.hasYearStep ? null : year
			);
		} catch (error) {
			actionError = $t(hubErrorKey(error));
		} finally {
			isBusy = false;
		}
	}

	/** Multiple choice (party and trivia): one tap locks the answer. */
	async function submitChoice(option: number) {
		if (!connection || isBusy || timeUp) return;
		isBusy = true;
		actionError = null;
		try {
			await connection.invoke('SubmitChoice', option);
		} catch (error) {
			actionError = $t(hubErrorKey(error));
		} finally {
			isBusy = false;
		}
	}

	async function submitDecisive(event: SubmitEvent) {
		event.preventDefault();
		if (!connection || !decisive.trim()) return;
		isBusy = true;
		actionError = null;
		try {
			await connection.invoke('SubmitDecisiveAnswer', decisive.trim());
		} catch (error) {
			actionError = $t(hubErrorKey(error));
		} finally {
			isBusy = false;
		}
	}

	// ── Page visibility ──
	// The phone reports when the game page is hidden (other tab or app, home screen, locked screen)
	// and for how long. The server counts it only while a question is open and shows it to the host.
	let hiddenAt: number | null = null;

	function reportHidden() {
		if (hiddenAt !== null || screen !== 'game') return;
		hiddenAt = Date.now();
		if (connection?.state === HubConnectionState.Connected) {
			connection.invoke('ReportPageHidden').catch(() => {
				// Best effort: a page being suspended may not get this out
			});
		}
	}

	async function reportVisible() {
		if (hiddenAt === null || screen !== 'game') return;
		const awaySeconds = (Date.now() - hiddenAt) / 1000;
		hiddenAt = null;

		// Coming back from the background: reconnect right away instead of waiting for SignalR's
		// next retry, then rejoin so the current question and answer state are fetched again.
		if (connection) {
			const action = connectionActionOnVisible(connection.state);
			if (action !== 'none') {
				connectionState = 'reconnecting';
				if (action === 'restart') await connection.stop().catch(() => {});
				if (!(await rejoin())) connectionState = 'disconnected';
			}
		}

		if (connection?.state === HubConnectionState.Connected) {
			connection.invoke('ReportPageVisible', awaySeconds).catch(() => {
				// Not critical: the server also counts disconnects as time away
			});
		}
	}

	function onVisibilityChange() {
		if (document.visibilityState === 'hidden') reportHidden();
		else void reportVisible();
	}

	function onPageShow(event: PageTransitionEvent) {
		// Restored from the back/forward cache: the old connection is gone
		if (event.persisted) void reportVisible();
	}

	async function retryConnection() {
		connectionState = 'reconnecting';
		if (!(await rejoin())) {
			connectionState = 'disconnected';
		}
	}

	onMount(load);

	onDestroy(() => {
		connection?.stop();
	});
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />
<svelte:window onpagehide={reportHidden} onpageshow={onPageShow} />

{#if view?.paused && view.phase !== 'Finished'}
	<PauseOverlay size="phone" resumeAt={view.resumeAt ?? null} />
{/if}

<svelte:head>
	<title>{info ? `${info.quizTitle} – Quizlas` : $t('live.join.pageTitle')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-4 py-6">
	{#if screen === 'game' && view}
		<header class="mb-4 flex items-center justify-between gap-3">
			<div class="min-w-0">
				<p class="truncate font-semibold">{view.nickname}</p>
				{#if view.team}
					<p class="truncate text-sm text-muted-foreground">{$t('live.player.team', { values: { team: view.team } })}</p>
				{/if}
			</div>
			<div class="text-right">
				<p class="text-2xl font-bold tabular-nums text-primary">{view.score}</p>
				<p class="text-xs text-muted-foreground">{$t('live.player.yourScore')}</p>
			</div>
		</header>

		{#if connectionState !== 'connected'}
			<div class="mb-4 flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm" role="status">
				<span class="flex items-center gap-2">
					<WifiOff class="size-4" />
					{connectionState === 'reconnecting' ? $t('live.player.reconnecting') : $t('live.player.connectionLost')}
				</span>
				{#if connectionState === 'disconnected'}
					<Button size="sm" variant="outline" onclick={retryConnection}>{$t('live.player.retry')}</Button>
				{/if}
			</div>
		{/if}
	{/if}

	{#if screen === 'loading'}
		<div class="flex flex-1 items-center justify-center" aria-busy="true">
			<span class="size-10 animate-spin rounded-full border-4 border-primary border-t-transparent motion-reduce:animate-none"></span>
		</div>
	{:else if screen === 'notFound'}
		<Card.Root class="my-auto">
			<Card.Content class="flex flex-col items-center gap-4 py-10 text-center">
				<XCircle class="size-12 text-destructive" />
				<p class="text-lg font-semibold">{$t('live.errors.notFound')}</p>
				<Button href="/join" size="lg" class="h-12 w-full">{$t('live.join.backToJoin')}</Button>
			</Card.Content>
		</Card.Root>
	{:else if screen === 'kicked'}
		<Card.Root class="my-auto">
			<Card.Content class="flex flex-col items-center gap-3 py-10 text-center">
				<XCircle class="size-12 text-muted-foreground" />
				<p class="text-lg font-semibold">{$t('live.player.kickedTitle')}</p>
				<p class="text-muted-foreground">{$t('live.player.kickedDescription')}</p>
				<Button href="/join" variant="outline" class="mt-2 h-12 w-full">{$t('live.join.backToJoin')}</Button>
			</Card.Content>
		</Card.Root>
	{:else if screen === 'join' && info}
		<Card.Root class="my-auto">
			<Card.Header class="text-center">
				<Badge variant="secondary" class="mx-auto font-mono tracking-widest">{info.code}</Badge>
				<Card.Description>{$t('live.join.quizLabel')}</Card.Description>
				<h1 class="text-2xl font-semibold leading-tight">{info.quizTitle}</h1>
				{#if tonightLine(info.extras)}
					<p class="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
						<Sparkles class="size-4 text-primary" aria-hidden="true" />{tonightLine(info.extras)}
					</p>
				{/if}
			</Card.Header>
			<Card.Content>
				{#if !info.acceptingPlayers}
					<p class="text-center text-muted-foreground" role="alert">{$t('live.join.notAccepting')}</p>
				{:else}
					<form class="space-y-5" onsubmit={join} novalidate>
						<div class="space-y-2">
							<Label for="nickname">{$t('live.join.nicknameLabel')}</Label>
							<Input
								id="nickname"
								bind:value={nickname}
								placeholder={$t('live.join.nicknamePlaceholder')}
								maxlength={20}
								autocomplete="nickname"
								enterkeyhint="done"
								aria-describedby="nickname-help"
								class="h-12 text-lg"
							/>
							<p id="nickname-help" class="text-xs text-muted-foreground">{$t('live.join.nicknameHelp')}</p>
						</div>

						{#if info.teams.length > 0}
							<fieldset class="space-y-2">
								<legend class="mb-2 text-sm font-medium">{$t('live.join.teamLabel')}</legend>
								<div class="grid grid-cols-2 gap-2">
									{#each info.teams as teamName (teamName)}
										<Button
											type="button"
											variant={team === teamName ? 'default' : 'outline'}
											class="h-12 text-base"
											aria-pressed={team === teamName}
											onclick={() => (team = teamName)}
										>
											{teamName}
										</Button>
									{/each}
								</div>
							</fieldset>
						{/if}

						{#if formError}
							<p class="text-sm text-destructive" role="alert">{formError}</p>
						{/if}

						<Button type="submit" size="lg" class="h-14 w-full text-lg" disabled={isBusy}>
							{isBusy ? $t('live.join.joining') : $t('live.join.joinButton')}
						</Button>
					</form>
				{/if}
			</Card.Content>
		</Card.Root>
	{:else if screen === 'game' && view}
		<div class="flex flex-1 flex-col gap-4" aria-live="polite">
			{#if view.phase === 'Lobby'}
				<div class="my-auto space-y-4 text-center">
					<CheckCircle2 class="mx-auto size-16 text-primary" />
					<h1 class="text-3xl font-bold">{$t('live.player.lobbyTitle')}</h1>
					<p class="text-muted-foreground">{$t('live.player.lobbyWaiting')}</p>
					<p class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
						<Users class="size-4" />
						{$t('live.player.playersInGame', { values: { count: view.playerCount } })}
					</p>
					{#if view.mode !== 'Classic'}
						<p class="mx-auto max-w-xs text-sm text-muted-foreground">
							{view.mode === 'Party' ? $t('mc.lobby.party') : $t('mc.lobby.trivia')}
						</p>
					{/if}
					{#if tonightLine(view.extras)}
						<p class="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
							<Sparkles class="size-4" aria-hidden="true" />{tonightLine(view.extras)}
						</p>
					{/if}
				</div>
			{:else if view.phase === 'Ready'}
				<div class="my-auto space-y-4 text-center" role="timer" aria-live="assertive">
					{#if readyCount !== null}
						<p class="text-xl font-semibold text-muted-foreground">{$t('hostStart.countdownLabel')}</p>
						{#key readyCount}
							<p class="ready-count text-[8rem] font-extrabold leading-none tabular-nums text-primary">{readyCount}</p>
						{/key}
					{:else}
						<Sparkles class="mx-auto size-14 text-primary" aria-hidden="true" />
						<h1 class="text-3xl font-bold">{$t('hostStart.player.title')}</h1>
						<p class="text-muted-foreground">{$t('hostStart.player.body')}</p>
					{/if}
				</div>
			{:else if view.phase === 'Question'}
				<div class="flex items-center justify-between gap-2">
					<p class="text-sm font-medium text-muted-foreground">
						{$t('live.player.questionOf', { values: { current: view.currentIndex + 1, total: view.totalQuestions } })}
						{#if view.sectionTitle}· {view.sectionTitle}{/if}
					</p>
					{#if view.isFinalRound}
						<Badge class="shrink-0 font-bold">{$t('extras.finalBadge')}</Badge>
					{/if}
				</div>
				{#if view.options}
					{@const options = view.options}
					<p class="text-2xl font-bold leading-snug">
						{view.prompt === 'Title' ? $t('mc.whichSong') : view.prompt === 'Artist' ? $t('mc.whichArtist') : view.questionText}
					</p>
					{#if view.prompt}
						<p class="flex items-center gap-2 text-sm text-muted-foreground">
							<Music class="size-4 text-primary" aria-hidden="true" />
							{$t('mc.listenOnTv')}
						</p>
					{/if}
					<McCountdown
						questionKey={`${view.currentIndex}`}
						seconds={view.answerWindowSeconds ?? MC_ANSWER_SECONDS}
						openedAt={view.questionOpenedAt}
						frozenSeconds={view.paused ? (view.pausedSecondsLeft ?? null) : null}
						onExpire={() => (timeUp = true)}
					/>
					<div class="transition-opacity motion-reduce:transition-none {timeUp && view.yourChoice === null ? 'opacity-40' : ''}">
						<McOptions {options} size="phone" selected={view.yourChoice} disabled={isBusy || timeUp} onSelect={submitChoice} />
					</div>
					<p class="text-center {timeUp && view.yourChoice === null ? 'font-semibold text-destructive' : 'text-muted-foreground'}" aria-live="polite">
						{view.yourChoice !== null ? $t('mc.locked') : timeUp ? $t('hostStart.player.timeUp') : $t('mc.tapToAnswer')}
					</p>
					{#if actionError}
						<p class="text-sm text-destructive" role="alert">{actionError}</p>
					{/if}
				{:else if view.hasAnswered}
					<div class="my-auto space-y-3 text-center">
						<Hourglass class="mx-auto size-14 text-primary" />
						<p class="text-2xl font-bold">{$t('live.player.answered')}</p>
						<p class="text-muted-foreground">{$t('live.player.answeredWaiting')}</p>
					</div>
				{:else}
					<p class="flex items-center gap-2 text-sm text-muted-foreground">
						<Music class="size-4 text-primary" />
						{$t('live.player.listen')}
					</p>
					<form
						class="flex flex-1 flex-col gap-5"
						onsubmit={(e) => {
							e.preventDefault();
							submitAnswer();
						}}
					>
						<div class="space-y-2">
							<Label for="artist" class="text-lg font-semibold">{$t('live.player.artistLabel')}</Label>
							<Input
								id="artist"
								bind:value={artist}
								placeholder={$t('live.player.artistPlaceholder')}
								maxlength={200}
								autocomplete="off"
								enterkeyhint="next"
								class="h-14 text-lg"
							/>
						</div>
						<div class="space-y-2">
							<Label for="answer" class="text-lg font-semibold">{view.questionText}</Label>
							<Input
								id="answer"
								bind:value={answer}
								placeholder={$t('live.player.answerPlaceholder')}
								maxlength={200}
								autocomplete="off"
								enterkeyhint="send"
								class="h-14 text-lg"
							/>
						</div>
						{#if view.hasYearStep}
							<YearSlider bind:value={year} id="year" size="lg" />
						{/if}
						{#if actionError}
							<p class="text-sm text-destructive" role="alert">{actionError}</p>
						{/if}
						<div class="mt-auto space-y-2">
							{#if hasAnyInput}
								<Button type="submit" size="lg" class="h-14 w-full text-lg" disabled={isBusy}>
									{isBusy ? $t('live.player.submitting') : $t('live.player.submit')}
								</Button>
							{:else}
								<Button type="button" variant="outline" size="lg" class="h-14 w-full text-lg" disabled={isBusy} onclick={() => submitAnswer(true)}>
									{$t('live.player.skip')}
								</Button>
							{/if}
						</div>
					</form>
				{/if}
			{:else if view.phase === 'Standings'}
				{@const moved = view.previousRank === null ? 0 : view.previousRank - view.rank}
				<div class="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="status">
					<p class="text-sm font-medium uppercase tracking-wider text-muted-foreground">{$t('standings.title')}</p>
					<p class="flex items-center gap-2 text-4xl font-extrabold">
						{$t('standings.yourPlace', { values: { place: view.rank } })}
						{#if moved !== 0}
							<span
								class="flex items-center text-2xl {moved > 0 ? 'text-primary' : 'text-destructive'}"
								aria-label={moved > 0
									? $t('standings.up', { values: { count: moved } })
									: $t('standings.down', { values: { count: -moved } })}
							>
								{#if moved > 0}<ArrowUp class="size-6" aria-hidden="true" />{:else}<ArrowDown class="size-6" aria-hidden="true" />{/if}
								<span aria-hidden="true">{Math.abs(moved)}</span>
							</span>
						{/if}
					</p>
					<p class="text-2xl font-bold tabular-nums {view.lastQuestionPoints > 0 ? 'text-primary' : 'text-muted-foreground'}">
						{view.lastQuestionPoints > 0
							? $t('standings.points', { values: { points: view.lastQuestionPoints } })
							: $t('standings.noPoints')}
					</p>
					<p class="text-muted-foreground">
						{view.ahead
							? $t('standings.behind', { values: { gap: view.ahead.score - view.score, name: view.ahead.nickname } })
							: $t('standings.leading')}
					</p>
				</div>
			{:else if (view.phase === 'Reveal' || view.phase === 'Scoreboard') && view.result}
				{@const result = view.result}
				<div class="flex items-center justify-between gap-2">
					<p class="text-sm font-medium text-muted-foreground">
						{$t('live.player.questionOf', { values: { current: view.currentIndex + 1, total: view.totalQuestions } })}
					</p>
					{#if view.isFinalRound}
						<Badge class="shrink-0 font-bold">{$t('extras.finalBadge')}</Badge>
					{/if}
				</div>
				<div class="flex flex-col items-center gap-2 text-center">
					<p class="{view.options && result.yourChoice === null ? 'text-3xl' : 'text-5xl'} font-extrabold tabular-nums {result.points > 0 ? 'text-primary' : 'text-muted-foreground'}">
						{view.options && result.yourChoice === null
							? $t('hostStart.player.noAnswerPoints')
							: $t('live.player.points', { values: { points: result.points } })}
					</p>
					<PointsBreakdown breakdown={result.breakdown} />
					<p class="text-muted-foreground">
						{$t('live.player.rank', { values: { rank: view.rank, total: view.playerCount } })}
					</p>
				</div>
				{#if view.options && result.correctOption !== null}
					<div class="space-y-3">
						<p class="text-lg font-semibold">
							{view.prompt === 'Title' ? $t('mc.whichSong') : view.prompt === 'Artist' ? $t('mc.whichArtist') : view.questionText}
						</p>
						<McOptions options={view.options} size="phone" selected={result.yourChoice} correct={result.correctOption} />
						{#if result.songTitle}
							<p class="text-center text-sm text-muted-foreground">
								{$t('mc.songWas', { values: { title: result.songTitle, artist: result.correctArtist ?? '' } })}
							</p>
						{/if}
					</div>
				{:else}
				<Card.Root>
					<Card.Content class="space-y-4 pt-6">
						{#each [
							{ label: $t('live.player.artist'), correct: result.artistCorrect, mine: result.yourArtist, right: result.correctArtist },
							{ label: view.questionText ?? $t('live.player.answer'), correct: result.answerCorrect, mine: result.yourAnswer, right: result.correctAnswer }
						] as row (row.label)}
							<div>
								<p class="text-sm font-medium text-muted-foreground">{row.label}</p>
								<p class="text-xl font-bold">{row.right ?? '–'}</p>
								<p class="mt-1 flex items-center gap-1.5 text-sm">
									{#if row.correct}
										<CheckCircle2 class="size-4 text-primary" />
										<span class="font-medium text-primary">{$t('live.player.correct')}</span>
									{:else}
										<XCircle class="size-4 text-destructive" />
										<span class="font-medium text-destructive">{$t('live.player.wrong')}</span>
									{/if}
									<span class="text-muted-foreground">· {row.mine || $t('live.player.noAnswer')}</span>
								</p>
							</div>
						{/each}
						{#if result.correctYear !== null}
							{@const diff = result.yourYear === null ? null : Math.abs(result.yourYear - result.correctYear)}
							<div>
								<p class="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
									<CalendarDays class="size-4" aria-hidden="true" />{$t('extras.yearLabel')}
								</p>
								<p class="text-xl font-bold tabular-nums">{result.correctYear}</p>
								<p class="mt-1 flex items-center gap-1.5 text-sm">
									{#if diff === null}
										<span class="text-muted-foreground">{$t('extras.yearResult.none')}</span>
									{:else}
										{#if result.breakdown.year > 0}
											<CheckCircle2 class="size-4 text-primary" />
										{:else}
											<XCircle class="size-4 text-destructive" />
										{/if}
										<span class="font-medium {result.breakdown.year > 0 ? 'text-primary' : 'text-destructive'}">
											{diff === 0
												? $t('extras.yearResult.exact')
												: result.breakdown.year > 0
													? $t('extras.yearResult.close', { values: { diff } })
													: $t('extras.yearResult.off', { values: { diff } })}
										</span>
										<span class="text-muted-foreground">· {result.yourYear}</span>
									{/if}
								</p>
							</div>
						{/if}
					</Card.Content>
				</Card.Root>
				{/if}
				{#if view.phase === 'Scoreboard'}
					{@render leaderboard()}
				{/if}
			{:else if view.phase === 'Reveal' || view.phase === 'Scoreboard'}
				{@render leaderboard()}
			{:else if view.phase === 'Decisive' || view.phase === 'DecisiveReveal'}
				<Badge variant="outline" class="w-fit">{$t('live.player.decisiveTitle')}</Badge>
				<p class="text-2xl font-bold">{view.decisiveQuestion}</p>
				{#if view.phase === 'DecisiveReveal' && view.decisiveAnswer}
					<p class="rounded-lg border-2 border-primary/40 bg-primary/10 p-4 text-xl font-bold">
						{$t('live.player.decisiveAnswer', { values: { answer: view.decisiveAnswer } })}
					</p>
				{:else if view.hasAnswered}
					<p class="text-muted-foreground">{$t('live.player.decisiveSubmitted')}</p>
				{:else}
					<form class="space-y-3" onsubmit={submitDecisive}>
						<Label for="decisive" class="sr-only">{$t('live.player.decisivePlaceholder')}</Label>
						<Input id="decisive" bind:value={decisive} placeholder={$t('live.player.decisivePlaceholder')} maxlength={200} autocomplete="off" enterkeyhint="send" class="h-14 text-lg" />
						{#if actionError}
							<p class="text-sm text-destructive" role="alert">{actionError}</p>
						{/if}
						<Button type="submit" size="lg" class="h-14 w-full text-lg" disabled={isBusy || !decisive.trim()}>
							{$t('live.player.submit')}
						</Button>
					</form>
				{/if}
			{:else if view.phase === 'Finished'}
				{@render finished()}
			{/if}
		</div>
	{/if}
</main>

{#snippet finished()}
	{#if view}
		<div class="relative space-y-1 text-center">
			{#if headlinePlace !== null && headlinePlace <= 3}
				<!-- CSS-only celebration for a podium finish, hidden for reduced motion -->
				<div class="confetti pointer-events-none absolute inset-x-0 -top-2 h-0" aria-hidden="true">
					{#each Array.from({ length: 14 }, (_, i) => i) as i (i)}
						<span style="--x: {(i * 37) % 100}%; --delay: {(i % 7) * 90}ms"></span>
					{/each}
				</div>
			{/if}
			<span class="trophy mx-auto block w-fit" aria-hidden="true"><Trophy class="size-14 text-warning" /></span>
			<h1 class="text-3xl font-bold">{$t('guestEnd.title')}</h1>
			{#if teamMode && myTeam && myTeamPlace !== null}
				<p class="text-xl font-semibold">
					{$t('guestEnd.teamPlace', { values: { team: myTeam.name, place: myTeamPlace, total: view.teams.length } })}
				</p>
				<p class="text-muted-foreground">
					{$t('guestEnd.yourPlace', { values: { place: view.rank, total: view.playerCount } })} ·
					{$t('guestEnd.yourScore', { values: { score: view.score } })}
				</p>
			{:else}
				<p class="text-xl font-semibold">{$t('guestEnd.yourPlace', { values: { place: view.rank, total: view.playerCount } })}</p>
				<p class="text-muted-foreground">{$t('guestEnd.yourScore', { values: { score: view.score } })}</p>
			{/if}
			{#if (view.roundNumber ?? 1) > 1 && view.eveningRank != null}
				<p class="mx-auto w-fit rounded-full bg-primary/10 px-4 py-1.5 font-semibold text-primary">
					{$t('nextRound.eveningPlace', { values: { place: view.eveningRank, total: view.playerCount, score: view.eveningScore ?? view.score } })}
				</p>
			{/if}
		</div>

		<Podium
			entries={teamMode ? teamPodium : playerPodium}
			label={teamMode ? $t('guestEnd.teamPodiumLabel') : $t('guestEnd.podiumLabel')}
			highlightLabel={teamMode ? $t('guestEnd.yourTeam') : $t('guestEnd.you')}
		/>

		{#if shareResult}
			<ShareResultButton
				result={shareResult}
				text={shareText}
				class="h-12 w-full"
				onShare={(method) => trackFunnel('guest_share', { method, kind: shareResult.kind })}
			/>
		{/if}

		<CreatorCta source="live" />

		{@render leaderboard()}

		<Button href="/spela" variant="ghost" class="gap-2">
			<Compass class="size-4" aria-hidden="true" />
			{$t('guestEnd.cta.secondary')}
		</Button>
	{/if}
{/snippet}

{#snippet leaderboard()}
	{#if view}
		{#if view.teams.length > 0}
			<Card.Root>
				<Card.Header class="pb-2"><Card.Title class="text-base">{$t('live.player.teams')}</Card.Title></Card.Header>
				<Card.Content>
					<ol class="space-y-1">
						{#each view.teams as teamScore (teamScore.name)}
							<li class="flex justify-between gap-2 {teamScore.name === view.team ? 'font-bold text-primary' : ''}">
								<span class="truncate">{teamScore.name}</span>
								<span class="tabular-nums">{teamScore.score}</span>
							</li>
						{/each}
					</ol>
				</Card.Content>
			</Card.Root>
		{/if}
		<Card.Root>
			<Card.Header class="pb-2"><Card.Title class="text-base">{$t('live.player.leaderboard')}</Card.Title></Card.Header>
			<Card.Content>
				<ol class="space-y-1">
					{#each view.leaderboard as entry, i (entry.nickname)}
						<li class="flex justify-between gap-2 {entry.nickname === view.nickname ? 'font-bold text-primary' : ''}">
							<span class="truncate">{i + 1}. {entry.nickname}{#if entry.nickname === view.nickname}{' '}({$t('live.player.you')}){/if}</span>
							<span class="tabular-nums">{entry.score}</span>
						</li>
					{/each}
				</ol>
			</Card.Content>
		</Card.Root>
	{/if}
{/snippet}

<style>
	.confetti span {
		display: none;
	}

	@media (prefers-reduced-motion: no-preference) {
		.confetti span {
			display: block;
			position: absolute;
			left: var(--x);
			top: 0;
			width: 8px;
			height: 12px;
			border-radius: 2px;
			background: var(--primary);
			opacity: 0;
			animation: confetti-fall 1.6s ease-out var(--delay) 2 both;
		}

		.confetti span:nth-child(3n + 1) {
			background: var(--warning);
		}

		.confetti span:nth-child(3n + 2) {
			background: var(--chart-2);
		}

		.trophy {
			animation: trophy-pop 700ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		}
	}

	@keyframes confetti-fall {
		0% {
			opacity: 1;
			transform: translateY(0) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translateY(260px) rotate(540deg);
		}
	}

	@keyframes trophy-pop {
		from {
			transform: scale(0.4);
		}
		to {
			transform: scale(1);
		}
	}

	.ready-count {
		animation: ready-pop 1s ease-out;
	}

	@keyframes ready-pop {
		from {
			transform: scale(1.4);
			opacity: 0;
		}
		30% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ready-count {
			animation: none;
		}
	}
</style>
