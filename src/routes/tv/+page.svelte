<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import { HubConnectionState, type HubConnection } from '@microsoft/signalr';
	import { t } from '$lib/i18n';
	import Logo from '$lib/components/brand/Logo.svelte';
	import { Button } from '$lib/components/ui/button';
	import JoinQrCode from '$lib/components/host/JoinQrCode.svelte';
	import TvGameScreen from '$lib/components/tv/TvGameScreen.svelte';
	import { createGameConnection, ensureStarted, hubErrorKey } from '$lib/live/game-connection';
	import { hostAudio } from '$lib/live/host-audio.svelte';
	import { elapsedSince, syncServerClock } from '$lib/live/server-clock';
	import { readTvScreen, writeTvScreen } from '$lib/live/tv';
	import type { LiveGameTvView, TvResumeResult, TvScreenInfo } from '$lib/types/tv';
	import { Maximize, Volume2, WifiOff } from '@lucide/svelte';

	let connection: HubConnection | null = null;
	let pairing = $state<TvScreenInfo | null>(null);
	let view = $state<LiveGameTvView | null>(null);
	let errorKey = $state<string | null>(null);
	let connectionLost = $state(false);
	let now = $state(Date.now());

	// Browsers only allow sound after a press on the page; a TV remote's OK counts.
	let soundOn = $state(false);

	const pairUrl = $derived(pairing && typeof window !== 'undefined' ? `${window.location.origin}/tv/pair/${pairing.code}` : '');
	const host = $derived(typeof window !== 'undefined' ? window.location.host : 'quizlas.se');

	// ──────────────────────────────────────────────
	// Connection
	// ──────────────────────────────────────────────

	function getConnection(): HubConnection {
		if (connection) return connection;
		connection = createGameConnection();
		connection.on('TvPaired', (next: LiveGameTvView) => {
			view = next;
			pairing = null;
		});
		connection.on('TvState', (next: LiveGameTvView) => {
			view = next;
		});
		// The host adjusts the TV's volume from their phone
		connection.on('TvVolume', (volume: number) => {
			hostAudio.setVolume(volume);
		});
		connection.on('TvUnpaired', () => {
			view = null;
			hostAudio.stop();
			void openScreen();
		});
		connection.onreconnecting(() => (connectionLost = true));
		connection.onreconnected(() => {
			connectionLost = false;
			void openScreen();
		});
		connection.onclose(() => (connectionLost = true));
		return connection;
	}

	/** Resumes this TV (paired: current game screen) or registers it and shows a code. */
	async function openScreen() {
		try {
			const conn = getConnection();
			await ensureStarted(conn);
			const stored = readTvScreen();
			if (stored) {
				try {
					const result = await conn.invoke<TvResumeResult>('TvResume', stored.screenId, stored.screenKey);
					view = result.view;
					if (result.pairing) showCode(result.pairing);
					errorKey = null;
					return;
				} catch {
					writeTvScreen(null);
				}
			}
			showCode(await conn.invoke<TvScreenInfo>('TvOpen'));
			view = null;
			errorKey = null;
		} catch (err) {
			errorKey = hubErrorKey(err);
		}
	}

	function showCode(info: TvScreenInfo) {
		pairing = info;
		writeTvScreen({ screenId: info.screenId, screenKey: info.screenKey });
	}

	async function refreshCode() {
		if (!connection || connection.state !== HubConnectionState.Connected) return;
		try {
			showCode(await connection.invoke<TvScreenInfo>('TvRefreshCode'));
		} catch {
			await openScreen();
		}
	}

	// A fresh code before the old one expires, so the screen never shows a dead code
	$effect(() => {
		const timer = setInterval(() => {
			now = Date.now();
			if (pairing && !view && new Date(pairing.expiresAt).getTime() - now < 20_000) void refreshCode();
		}, 5000);
		return () => clearInterval(timer);
	});

	// ──────────────────────────────────────────────
	// Sound: the TV plays each question's clip
	// ──────────────────────────────────────────────

	function enableSound() {
		hostAudio.unlock();
		soundOn = true;
		if (view?.phase === 'Question' && view.previewUrl) playCurrent(view);
	}

	// Party: the song follows the server's clock, so it ends together with the countdown
	function playCurrent(current: LiveGameTvView) {
		const synced = current.mode === 'Party';
		void hostAudio.play(current.previewUrl, { position: synced ? () => elapsedSince(current.questionOpenedAt) : undefined });
	}

	// Every view carries the server's clock (also after a resume)
	$effect(() => {
		syncServerClock(view?.serverNow);
	});

	let playedKey: string | null = null;
	$effect(() => {
		const current = view;
		const on = soundOn;
		untrack(() => {
			if (!current || !on) return;
			const key = `${current.code}:${current.currentQuestionId ?? current.currentIndex}`;
			if (current.phase === 'Question') {
				if (key !== playedKey && current.previewUrl) {
					playedKey = key;
					playCurrent(current);
				}
			} else if (current.phase !== 'Reveal' && current.phase !== 'Scoreboard') {
				hostAudio.stop();
			}
		});
	});

	// "Pausa": the clip stops while the game is paused and continues when it goes on again (party
	// clips seek to where the server's clock says they should be)
	let pausedSound = false;
	$effect(() => {
		const paused = view?.paused === true;
		untrack(() => {
			if (paused) {
				if (hostAudio.playing) {
					pausedSound = true;
					hostAudio.pause();
				}
			} else if (pausedSound) {
				pausedSound = false;
				if (soundOn && view?.phase === 'Question') void hostAudio.play();
			}
		});
	});

	// ──────────────────────────────────────────────
	// Screen
	// ──────────────────────────────────────────────

	// Keep a computer or TV stick from dimming the screen mid-quiz (where supported)
	let wakeLock: { release: () => Promise<void> } | null = null;
	async function keepAwake() {
		try {
			const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } };
			wakeLock = (await nav.wakeLock?.request('screen')) ?? null;
		} catch {
			wakeLock = null;
		}
	}

	function onVisibility() {
		if (document.visibilityState !== 'visible') return;
		void keepAwake();
		if (connection && connection.state === HubConnectionState.Disconnected) void openScreen();
	}

	function toggleFullscreen() {
		if (document.fullscreenElement) void document.exitFullscreen();
		else void document.documentElement.requestFullscreen?.().catch(() => {});
	}

	onMount(() => {
		document.addEventListener('visibilitychange', onVisibility);
		void keepAwake();
		void openScreen();
	});

	onDestroy(() => {
		if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
		void wakeLock?.release().catch(() => {});
		connection?.stop();
		hostAudio.stop();
	});
</script>

<svelte:head>
	<title>{$t('tv.pageTitle')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="dark min-h-dvh bg-background text-foreground">
	{#if view}
		<TvGameScreen {view} />
		{#if !soundOn}
			<div class="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm">
				<div class="max-w-xl space-y-6 text-center">
					<p class="text-[clamp(1.5rem,3vw,2.5rem)] font-bold">{$t('tv.sound.title')}</p>
					<p class="text-xl text-muted-foreground">{$t('tv.sound.body')}</p>
					<!-- svelte-ignore a11y_autofocus -->
					<Button size="lg" class="h-20 px-12 text-2xl" autofocus onclick={enableSound}>
						<Volume2 class="mr-3 size-8" aria-hidden="true" />
						{$t('tv.sound.button')}
					</Button>
				</div>
			</div>
		{:else if hostAudio.blocked && view.phase === 'Question'}
			<div class="fixed inset-x-0 bottom-8 z-50 flex justify-center">
				<Button size="lg" class="h-16 px-8 text-xl shadow-2xl" onclick={() => hostAudio.play()}>
					<Volume2 class="mr-2 size-6" aria-hidden="true" />{$t('hostStart.tapToPlay')}
				</Button>
			</div>
		{/if}
	{:else}
		<main class="flex min-h-dvh flex-col items-center justify-center gap-10 p-8 text-center">
			<Logo class="h-14 w-auto" />
			{#if pairing}
				<div class="grid items-center gap-12 md:grid-cols-[auto_1fr]">
					<div class="rounded-2xl bg-white p-4">
						<JoinQrCode url={pairUrl} class="size-60 md:size-72" alt={$t('tv.pairQrAlt')} />
					</div>
					<div class="space-y-6 text-center md:text-left">
						<h1 class="text-[clamp(1.75rem,3.5vw,3rem)] font-bold leading-tight">{$t('tv.title')}</h1>
						<p class="max-w-xl text-[clamp(1.1rem,2vw,1.75rem)] text-muted-foreground">{$t('tv.instructions')}</p>
						<p class="font-mono text-[clamp(4.5rem,12vw,10rem)] font-extrabold leading-none tracking-[0.15em] text-primary" aria-label={$t('tv.codeLabel', { values: { code: pairing.code.split('').join(' ') } })}>
							{pairing.code}
						</p>
						<p class="text-lg text-muted-foreground">{$t('tv.orScan', { values: { host } })}</p>
					</div>
				</div>
			{:else if errorKey}
				<div class="space-y-6">
					<p class="text-2xl">{$t(errorKey)}</p>
					<!-- svelte-ignore a11y_autofocus -->
					<Button size="lg" class="h-16 px-10 text-xl" autofocus onclick={openScreen}>{$t('tv.retry')}</Button>
				</div>
			{:else}
				<p class="animate-pulse text-2xl text-muted-foreground motion-reduce:animate-none">{$t('tv.connecting')}</p>
			{/if}
			<Button variant="ghost" size="lg" class="text-lg" onclick={toggleFullscreen}>
				<Maximize class="mr-2 size-5" aria-hidden="true" />{$t('tv.fullscreen')}
			</Button>
		</main>
	{/if}
	{#if connectionLost}
		<div class="fixed left-4 top-4 z-50 flex items-center gap-2 rounded-full bg-destructive px-4 py-2 text-destructive-foreground" role="status">
			<WifiOff class="size-5" aria-hidden="true" />{$t('tv.connectionLost')}
		</div>
	{/if}
</div>
