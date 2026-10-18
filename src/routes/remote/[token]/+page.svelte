<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import type { HubConnection } from '@microsoft/signalr';
	import { t } from '$lib/i18n';
	import { createGameConnection, ensureStarted, hubErrorCode, hubErrorKey } from '$lib/live/game-connection';
	import type { RemoteCommand, RemotePairResult, RemoteStatus } from '$lib/live/remote-connection';
	import { formatAway } from '$lib/live/away-time';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import {
		ChevronLeft,
		ChevronRight,
		Play,
		Pause,
		Eye,
		EyeOff,
		Trophy,
		Gamepad2,
		WifiOff,
		Loader2,
		QrCode,
		Volume1,
		Volume2,
		Coffee
	} from '@lucide/svelte';

	type ViewState = 'connecting' | 'paired' | 'error' | 'revoked';

	const STORAGE_KEY = 'quizlas_remote_pairing';
	const token = $derived(page.params.token ?? '');

	let connection: HubConnection | null = null;
	let view = $state<ViewState>('connecting');
	let errorKey = $state<string | null>(null);
	let isTokenError = $state(false);
	let status = $state<RemoteStatus | null>(null);
	let screenConnected = $state(true);
	let reconnecting = $state(false);
	let showSecret = $state(false);
	let sending = $state<RemoteCommand | null>(null);
	let wakeLockSupported = $state(true);
	let wakeLock: WakeLockSentinel | null = null;

	interface StoredPairing {
		token: string;
		sessionId: string;
		remoteKey: string;
	}

	function readPairing(): StoredPairing | null {
		try {
			const raw = sessionStorage.getItem(STORAGE_KEY);
			const value = raw ? (JSON.parse(raw) as StoredPairing) : null;
			return value?.token === token ? value : null;
		} catch {
			return null;
		}
	}

	function writePairing(value: StoredPairing | null) {
		try {
			if (value) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
			else sessionStorage.removeItem(STORAGE_KEY);
		} catch {
			// Private mode: a reload then needs a new QR scan, which is fine
		}
	}

	// Hide the answer again whenever the screen moves to another question
	let lastQuestionKey = '';
	$effect(() => {
		const key = `${status?.stage}|${status?.questionNumber}|${status?.songTitle}`;
		if (key !== lastQuestionKey) {
			lastQuestionKey = key;
			showSecret = false;
		}
	});

	onMount(() => {
		connect();
		requestWakeLock();
		document.addEventListener('visibilitychange', onVisibilityChange);
	});

	onDestroy(() => {
		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', onVisibilityChange);
		}
		wakeLock?.release().catch(() => {});
		connection?.stop();
	});

	function applyPairResult(result: RemotePairResult) {
		writePairing({ token, sessionId: result.sessionId, remoteKey: result.remoteKey });
		if (result.status) status = result.status;
		screenConnected = result.screenConnected;
		view = 'paired';
	}

	async function identify(conn: HubConnection) {
		const stored = readPairing();
		const result = stored
			? await conn.invoke<RemotePairResult>('RemoteResume', stored.sessionId, stored.remoteKey)
			: await conn.invoke<RemotePairResult>('RemotePair', token);
		applyPairResult(result);
	}

	async function connect() {
		view = 'connecting';
		errorKey = null;
		await connection?.stop();
		const conn = createGameConnection();
		connection = conn;
		conn.on('RemoteStatus', (value: RemoteStatus) => {
			status = value;
			screenConnected = true;
		});
		conn.on('ScreenDisconnected', () => {
			screenConnected = false;
		});
		conn.on('ScreenConnected', () => {
			screenConnected = true;
		});
		conn.on('RemoteRevoked', () => {
			writePairing(null);
			view = 'revoked';
			conn.stop();
		});
		conn.onreconnecting(() => {
			reconnecting = true;
		});
		conn.onreconnected(async () => {
			try {
				await identify(conn);
			} catch (err) {
				fail(err);
			} finally {
				reconnecting = false;
			}
		});

		try {
			await ensureStarted(conn);
			await identify(conn);
		} catch (err) {
			fail(err);
		}
	}

	function fail(err: unknown) {
		const code = hubErrorCode(err);
		isTokenError = code.startsWith('Remote.Token') || code === 'Remote.NotPaired' || code === 'Remote.SessionNotFound';
		if (isTokenError) writePairing(null);
		errorKey = hubErrorKey(err);
		view = 'error';
	}

	async function send(command: RemoteCommand) {
		if (!connection || view !== 'paired') return;
		navigator.vibrate?.(10);
		sending = command;
		try {
			await connection.invoke('RemoteCommand', command);
		} catch (err) {
			fail(err);
		} finally {
			sending = null;
		}
	}

	async function requestWakeLock() {
		if (!('wakeLock' in navigator)) {
			wakeLockSupported = false;
			return;
		}
		try {
			wakeLock = await navigator.wakeLock.request('screen');
		} catch {
			// Denied (e.g. low battery) - the hint below covers it
			wakeLockSupported = false;
		}
	}

	function onVisibilityChange() {
		// Wake locks are released when the page is hidden; take it again when we come back
		if (document.visibilityState === 'visible' && view === 'paired') requestWakeLock();
	}

	const stageLabel = $derived.by(() => {
		if (!status) return $t('remote.page.waitingForScreen');
		switch (status.stage) {
			case 'intro':
				return $t('remote.page.intro');
			case 'Lobby':
				return $t('remote.page.lobby');
			case 'Ready':
				return $t('hostStart.remoteReady');
			case 'section-intro':
				return $t('remote.page.sectionIntro');
			case 'Scoreboard':
			case 'Standings':
				return $t('remote.page.scoreboard');
			case 'Finished':
				return $t('remote.page.finished');
			case 'decisive':
			case 'Decisive':
			case 'DecisiveReveal':
				return $t('remote.page.decisive');
			default:
				return status.questionNumber && status.totalQuestions
					? $t('remote.page.questionOf', { values: { current: status.questionNumber, total: status.totalQuestions } })
					: '';
		}
	});

	const canStart = $derived(
		!!status && ((status.stage === 'intro' && status.mode === 'single') || status.stage === 'Lobby' || status.stage === 'Ready')
	);
	const canScoreboard = $derived(
		!!status && status.mode === 'phone' && (status.stage === 'Question' || status.stage === 'Reveal')
	);
	// "Pausa" exists while a game is running (not on the intro or when it has ended)
	const canPause = $derived(
		!!status && status.stage !== null && status.stage !== 'intro' && status.stage !== 'Finished' && status.stage !== 'finished'
	);
	const isPaused = $derived(status?.paused === true);

	const inQuestion = $derived(
		!!status &&
			['question', 'reveal', 'Question', 'Reveal', 'decisive', 'Decisive', 'DecisiveReveal'].includes(status.stage ?? '')
	);
	/** Players with any time away from the game page (host-only, so it lives on the remote). */
	const awayEntries = $derived(
		(status?.mode === 'phone' ? (status.away ?? []) : [])
			.filter((a) => a.totalSeconds > 0 || a.isAwayNow)
			.sort((a, b) => Number(b.isAwayNow) - Number(a.isAwayNow) || b.totalSeconds - a.totalSeconds)
	);
	const hasSecret = $derived(!!status && (!!status.answer || !!status.songTitle) && inQuestion);
</script>

<svelte:head>
	<title>{$t('remote.page.title')} | Quizlas</title>
	<meta name="robots" content="noindex, nofollow" />
	<meta name="theme-color" content="#121212" />
</svelte:head>

<main id="main-content" class="flex min-h-dvh flex-col bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
	<header class="mb-4 flex items-center gap-2">
		<Gamepad2 class="size-5 text-primary" aria-hidden="true" />
		<span class="font-semibold">{$t('remote.page.title')}</span>
		{#if reconnecting || (view === 'paired' && !screenConnected)}
			<Badge variant="destructive" class="ml-auto gap-1" role="status">
				<WifiOff class="size-3" />
				{reconnecting ? $t('remote.page.reconnecting') : $t('remote.page.screenOffline')}
			</Badge>
		{/if}
	</header>

	{#if view === 'connecting'}
		<div class="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground" role="status">
			<Loader2 class="size-8 animate-spin motion-reduce:animate-none" />
			<p>{$t('remote.page.connecting')}</p>
		</div>
	{:else if view === 'error' || view === 'revoked'}
		<div class="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="alert">
			<div class="flex size-16 items-center justify-center rounded-full bg-muted">
				<QrCode class="size-8 text-muted-foreground" />
			</div>
			<h1 class="text-xl font-semibold">
				{view === 'revoked' ? $t('remote.page.revoked') : $t(errorKey ?? 'remote.errors.sessionNotFound')}
			</h1>
			{#if view === 'revoked' || isTokenError}
				<p class="max-w-xs text-muted-foreground">{$t('remote.errors.scanAgain')}</p>
			{:else}
				<Button onclick={connect}>{$t('remote.page.retry')}</Button>
			{/if}
		</div>
	{:else}
		<section class="mb-4 space-y-1" aria-live="polite">
			{#if status?.quizTitle}
				<p class="truncate text-sm text-muted-foreground">{status.quizTitle}</p>
			{/if}
			<h1 class="text-2xl font-bold leading-tight">{stageLabel}</h1>
			{#if status?.sectionTitle && inQuestion}
				<p class="truncate text-sm text-muted-foreground">{status.sectionTitle}</p>
			{/if}
		</section>

		{#if hasSecret && status}
			<button
				type="button"
				class="mb-4 w-full rounded-xl border bg-card p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				onclick={() => (showSecret = !showSecret)}
				aria-expanded={showSecret}
				aria-label={showSecret ? $t('remote.page.hide') : $t('remote.page.tapToShow')}
			>
				<div class="mb-2 flex items-center justify-between">
					<span class="text-xs font-semibold uppercase tracking-wider text-primary">{$t('remote.page.hostOnly')}</span>
					{#if showSecret}<EyeOff class="size-4 text-muted-foreground" />{:else}<Eye class="size-4 text-muted-foreground" />{/if}
				</div>
				<div class={showSecret ? '' : 'select-none blur-md'} aria-hidden={!showSecret}>
					{#if status.songTitle}
						<p class="text-sm text-muted-foreground">{$t('remote.page.song')}</p>
						<p class="font-medium">{status.songTitle}{status.songArtist ? ` – ${status.songArtist}` : ''}</p>
					{/if}
					{#if status.answer}
						<p class="mt-2 text-sm text-muted-foreground">{$t('remote.page.answer')}</p>
						<p class="text-lg font-bold">{status.answer}</p>
					{/if}
				</div>
				{#if !showSecret}
					<p class="mt-2 text-sm text-muted-foreground">{$t('remote.page.tapToShow')}</p>
				{/if}
			</button>
		{/if}

		{#if awayEntries.length > 0}
			<div class="mb-4 rounded-xl border bg-card p-4">
				<p class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
					<EyeOff class="size-4" aria-hidden="true" />
					{$t('awayTime.title')}
				</p>
				<ul class="space-y-1 text-sm">
					{#each awayEntries as a (a.nickname)}
						<li class="flex items-center justify-between gap-2">
							<span class="flex min-w-0 items-center gap-1.5">
								<span class="truncate font-medium">{a.nickname}</span>
								{#if a.isAwayNow}
									<Badge variant="secondary" class="shrink-0">{$t('awayTime.awayNowShort')}</Badge>
								{/if}
							</span>
							<span class="shrink-0 tabular-nums text-muted-foreground">
								{formatAway(a.totalSeconds, $t) ?? '–'}
							</span>
						</li>
					{/each}
				</ul>
			</div>
		{/if}

		<div class="mt-auto space-y-3">
			{#if isPaused}
				<p class="rounded-xl border border-primary/30 bg-primary/5 p-3 text-center font-semibold" role="status">
					{$t('pause.body')}
				</p>
				<Button class="h-20 w-full text-xl" onclick={() => send('resume')} disabled={sending !== null}>
					<Play class="mr-2 size-7" />{$t('pause.resume')}
				</Button>
			{:else if canStart}
				<Button class="h-16 w-full text-lg" onclick={() => send('start')} disabled={sending !== null}>
					<Play class="mr-2 size-6" />
					{$t('remote.page.start')}
				</Button>
			{/if}

			{#if inQuestion && !isPaused}
				<Button
					class="h-20 w-full text-xl"
					variant={status?.isPlaying ? 'secondary' : 'default'}
					onclick={() => send('togglePlay')}
					disabled={sending !== null}
					aria-pressed={status?.isPlaying ?? false}
				>
					{#if status?.isPlaying}
						<Pause class="mr-2 size-7" />{$t('remote.page.pause')}
					{:else}
						<Play class="mr-2 size-7" />{$t('remote.page.play')}
					{/if}
				</Button>
				<Button
					class="h-16 w-full text-lg"
					variant="outline"
					onclick={() => send('reveal')}
					disabled={sending !== null || !!status?.revealed}
				>
					<Eye class="mr-2 size-6" />
					{$t('remote.page.reveal')}
				</Button>
			{/if}

			{#if canScoreboard && !isPaused}
				<Button class="h-14 w-full" variant="outline" onclick={() => send('scoreboard')} disabled={sending !== null}>
					<Trophy class="mr-2 size-5" />
					{$t('remote.page.showScoreboard')}
				</Button>
			{/if}

			<div class="grid grid-cols-2 gap-3" class:hidden={isPaused}>
				<Button
					class="h-16 text-lg"
					variant="outline"
					onclick={() => send('previous')}
					disabled={sending !== null || !status?.canGoPrevious}
				>
					<ChevronLeft class="mr-1 size-6" />
					{$t('remote.page.previous')}
				</Button>
				<Button
					class="h-16 text-lg"
					onclick={() => send('next')}
					disabled={sending !== null || !status?.canGoNext}
				>
					{$t('remote.page.next')}
					<ChevronRight class="ml-1 size-6" />
				</Button>
			</div>

			{#if canPause && !isPaused}
				<Button class="h-14 w-full" variant="outline" onclick={() => send('pause')} disabled={sending !== null}>
					<Coffee class="mr-2 size-5" />{$t('pause.pauseQuiz')}
				</Button>
			{/if}

			{#if status?.volume != null}
				<div class="flex items-center justify-between gap-3 rounded-xl border p-2" role="group" aria-label={$t('volume.label')}>
					<Button
						variant="ghost"
						class="h-12 w-14"
						onclick={() => send('volumeDown')}
						disabled={sending !== null || status.volume <= 0}
						aria-label={$t('volume.down')}
					>
						<Volume1 class="size-6" aria-hidden="true" />
					</Button>
					<span class="text-sm font-medium tabular-nums">{$t('volume.label')} {Math.round(status.volume * 100)} %</span>
					<Button
						variant="ghost"
						class="h-12 w-14"
						onclick={() => send('volumeUp')}
						disabled={sending !== null || status.volume >= 1}
						aria-label={$t('volume.up')}
					>
						<Volume2 class="size-6" aria-hidden="true" />
					</Button>
				</div>
			{/if}

			{#if !wakeLockSupported}
				<p class="text-center text-xs text-muted-foreground">{$t('remote.page.keepScreenOn')}</p>
			{/if}
		</div>
	{/if}
</main>
