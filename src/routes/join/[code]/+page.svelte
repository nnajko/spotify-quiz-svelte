<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import type { HubConnection } from '@microsoft/signalr';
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
	import { CheckCircle2, XCircle, Music, Trophy, WifiOff, Hourglass, Users } from '@lucide/svelte';

	type Screen = 'loading' | 'join' | 'game' | 'kicked' | 'notFound';
	interface StoredPlayer {
		playerId: string;
		playerKey: string;
	}

	const code = $derived(normalizeJoinCode(page.params.code ?? ''));
	const storageKey = $derived(`live_player_${code}`);

	let screen = $state<Screen>('loading');
	let info = $state<LiveGameInfo | null>(null);
	let view = $state<LiveGamePlayerView | null>(null);
	let connectionState = $state<'connected' | 'reconnecting' | 'disconnected'>('connected');
	let formError = $state<string | null>(null);
	let isBusy = $state(false);

	let nickname = $state('');
	let team = $state<string | null>(null);
	let artist = $state('');
	let answer = $state('');
	let decisive = $state('');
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
			}
			actionError = null;
		}
	});

	function readStored(): StoredPlayer | null {
		try {
			const raw = sessionStorage.getItem(storageKey);
			return raw ? (JSON.parse(raw) as StoredPlayer) : null;
		} catch {
			return null;
		}
	}

	function writeStored(value: StoredPlayer | null) {
		try {
			if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
			else sessionStorage.removeItem(storageKey);
		} catch {
			// Private mode - reconnect after reload just won't work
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
			await connection.invoke('SubmitAnswer', skip ? '' : artist.trim(), skip ? '' : answer.trim());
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
				<Card.Title class="text-2xl">{info.quizTitle}</Card.Title>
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
				</div>
			{:else if view.phase === 'Question'}
				<p class="text-sm font-medium text-muted-foreground">
					{$t('live.player.questionOf', { values: { current: view.currentIndex + 1, total: view.totalQuestions } })}
					{#if view.sectionTitle}· {view.sectionTitle}{/if}
				</p>
				{#if view.hasAnswered}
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
						{#if actionError}
							<p class="text-sm text-destructive" role="alert">{actionError}</p>
						{/if}
						<div class="mt-auto space-y-2">
							{#if artist.trim() || answer.trim()}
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
			{:else if (view.phase === 'Reveal' || view.phase === 'Scoreboard') && view.result}
				{@const result = view.result}
				<p class="text-sm font-medium text-muted-foreground">
					{$t('live.player.questionOf', { values: { current: view.currentIndex + 1, total: view.totalQuestions } })}
				</p>
				<div class="text-center">
					<p class="text-5xl font-extrabold tabular-nums {result.points > 0 ? 'text-primary' : 'text-muted-foreground'}">
						{$t('live.player.points', { values: { points: result.points } })}
					</p>
					<p class="mt-1 text-muted-foreground">
						{$t('live.player.rank', { values: { rank: view.rank, total: view.playerCount } })}
					</p>
				</div>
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
					</Card.Content>
				</Card.Root>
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
				<div class="space-y-2 text-center">
					<Trophy class="mx-auto size-16 text-primary" />
					<h1 class="text-3xl font-bold">{$t('live.player.finishedTitle')}</h1>
					<p class="text-lg">{$t('live.player.finalRank', { values: { rank: view.rank, total: view.playerCount } })}</p>
				</div>
				{@render leaderboard()}
				<Button href="/" size="lg" class="mt-auto h-14 w-full text-lg">{$t('live.player.createOwn')}</Button>
			{/if}
		</div>
	{/if}
</main>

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
							<span class="truncate">{i + 1}. {entry.nickname}{#if entry.nickname === view.nickname} ({$t('live.player.you')}){/if}</span>
							<span class="tabular-nums">{entry.score}</span>
						</li>
					{/each}
				</ol>
			</Card.Content>
		</Card.Root>
	{/if}
{/snippet}
