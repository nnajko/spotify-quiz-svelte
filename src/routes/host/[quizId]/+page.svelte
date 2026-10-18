<script lang="ts">
	import Logo from '$lib/components/brand/Logo.svelte';
	import { markGamePlayed } from '$lib/utils/install';
	import { Progress } from '$lib/components/ui/progress';
	import { Switch } from '$lib/components/ui/switch';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import Tip from '$lib/components/app/Tip.svelte';
	import { onMount, onDestroy, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ErrorState, { errorKindFromCode } from '$lib/components/app/ErrorState.svelte';
	import { loginUrl } from '$lib/utils/redirect';
	import type { HubConnection } from '@microsoft/signalr';
	import { toast } from 'svelte-sonner';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { getPartyRound } from '$lib/api/party';
	import McOptions from '$lib/components/mc/McOptions.svelte';
	import McCountdown from '$lib/components/mc/McCountdown.svelte';
	import { MC_ANSWER_SECONDS, MC_OPTIONS, START_COUNTDOWN_SECONDS } from '$lib/components/mc/options';
	import { hostAudio } from '$lib/live/host-audio.svelte';
	import { createWakeLock } from '$lib/live/wake-lock';
	import { elapsedSince, syncServerClock } from '$lib/live/server-clock';
	import { startQuizPlay, completeQuizPlay } from '$lib/api/play-tracking';
	import { createLiveGame } from '$lib/api/live-games';
	import { createGameConnection, ensureStarted, hubErrorKey } from '$lib/live/game-connection';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { trackFunnel, trackQuizStart } from '$lib/analytics';
	import type { PartyPrompt, PartyRound, Quiz, Question, Section } from '$lib/types/api';
	import type { LiveGameHostView, LiveGameMode } from '$lib/types/live-game';
	import { Button } from '$lib/components/ui/button';
	import * as Accordion from '$lib/components/ui/accordion';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import HostAudioPlayer from '$lib/components/host/HostAudioPlayer.svelte';
	import JoinQrCode from '$lib/components/host/JoinQrCode.svelte';
	import RemoteControlDialog from '$lib/components/host/RemoteControlDialog.svelte';
	import TvPairDialog from '$lib/components/host/TvPairDialog.svelte';
	import TvControllerPanel, { type ControllerQuestion } from '$lib/components/host/TvControllerPanel.svelte';
	import { readActiveHostGame, writeActiveHostGame } from '$lib/live/tv';
	import type { TvStatus } from '$lib/types/tv';
	import TvHelpDialog from '$lib/components/host/TvHelpDialog.svelte';
	import VolumeControl from '$lib/components/host/VolumeControl.svelte';
	import PauseOverlay from '$lib/components/live/PauseOverlay.svelte';
	import NextRoundDialog from '$lib/components/live/NextRoundDialog.svelte';
	import { startNextRound } from '$lib/api/live-games';
	import ActiveGamesCard from '$lib/components/app/ActiveGamesCard.svelte';
	import { getLiveGameHostAccess } from '$lib/api/my-live-games';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import { readHostSetup, writeHostSetup } from '$lib/utils/host-setup';
	import Podium, { type PodiumEntry } from '$lib/components/live/Podium.svelte';
	import ShareResultButton from '$lib/components/live/ShareResultButton.svelte';
	import CreateOwnCard from '$lib/components/play/CreateOwnCard.svelte';
	import PointsBreakdown from '$lib/components/live/PointsBreakdown.svelte';
	import StandingsBoard, { type StandingsEntry } from '$lib/components/live/StandingsBoard.svelte';
	import { activeExtraKeys } from '$lib/utils/game-extras';
	import { eligibleYear } from '$lib/utils/year-guess';
	import type { GameResult } from '$lib/utils/game-result';
	import { RemoteScreen, type RemoteCommand, type RemoteSessionInfo } from '$lib/live/remote-connection';
	import {
		Play,
		ChevronRight,
		ChevronLeft,
		Eye,
		AlertCircle,
		Monitor,
		Smartphone,
		Star,
		Music,
		Maximize,
		Minimize,
		X,
		Plus,
		Minus,
		Trophy,
		CheckCircle2,
		XCircle,
		Users,
		Keyboard,
		Copy,
		WifiOff,
		Gamepad2,
		Printer,
		Loader2,
		RotateCcw,
		Sparkles,
		CalendarDays,
		Flame,
		EyeOff,
		Volume2,
		VolumeX,
		ChevronDown,
		SlidersHorizontal,
		Tv,
		Pause,
		Play as PlayIcon
	} from '@lucide/svelte';
	import { formatAway } from '$lib/live/away-time';

	type Mode = 'single' | 'phone';
	type SingleState = 'intro' | 'section-intro' | 'playing' | 'decisive';
	interface FlatQuestion {
		section: Section;
		sectionIndex: number;
		question: Question;
		/** Multiple choice (party and trivia): the options and which one is right. */
		mc?: { options: string[]; correctIndex: number; prompt: PartyPrompt | null };
	}

	const quizId = $derived(page.params.quizId);
	const hostStorageKey = $derived(`live_host_${quizId}`);

	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	const hostErrorKind = $derived(errorKindFromCode(errorCode ?? 'Quiz.NotFound'));

	// Mode selection (intro). Phones is the default; everything else is under "Fler inställningar".
	let mode = $state<Mode>('phone');
	let teamMode = $state(false);
	let teamNames = $state<string[]>([]);
	let isCreating = $state(false);
	let resumable = $state(false);

	// Extra skoj (all on by default; the speed bonus only exists with phones)
	let guessYear = $state(true);
	let speedBonus = $state(true);
	let doubleFinal = $state(true);
	/** Phone mode: the "Final – dubbla poäng!" screen shown once before the last round. */
	let showFinalIntro = $state(false);
	let finalIntroSeen = false;

	// "Hjälp mig välja" (inside Fler inställningar): two quick questions set the mode and teams
	type GroupSize = 'small' | 'medium' | 'large';
	let groupSize = $state<GroupSize | null>(null);
	let allHavePhones = $state<boolean | null>(null);
	let helpApplied = $state(false);
	let moreSettingsOpen = $state(false);
	let tvHelpOpen = $state(false);
	/** True when the host's last setup (from this browser) was applied. */
	let setupRemembered = $state(false);
	/** Coming from "Kör på TV" (?mode=phones): go straight to the join screen. */
	let autoStarting = $state(false);
	const phonesUrl = $derived(`/host/${quizId}?mode=phones`);

	// Single-screen state
	let singleState = $state<SingleState>('intro');
	let index = $state(0);
	let showAnswer = $state(false);
	let showDecisiveAnswer = $state(false);

	// Phone-mode state
	let connection: HubConnection | null = null;
	let hostView = $state<LiveGameHostView | null>(null);

	// Time away per player (other tab or app, locked screen) is tracked by the server and shown to
	// the host only. This switch just hides it on the shared TV; it's remembered per browser.
	const SHOW_AWAY_KEY = 'quizlas_host_show_away';
	let showAway = $state(readShowAway());

	function readShowAway(): boolean {
		try {
			return typeof localStorage === 'undefined' || localStorage.getItem(SHOW_AWAY_KEY) !== '0';
		} catch {
			return true;
		}
	}

	function setShowAway(value: boolean) {
		showAway = value;
		try {
			localStorage.setItem(SHOW_AWAY_KEY, value ? '1' : '0');
		} catch {
			// Storage blocked: the choice just isn't remembered
		}
	}

	const awayText = (seconds: number) => formatAway(seconds, $t);
	let liveCode = $state<string | null>(null);
	let connectionLost = $state(false);

	let player = $state<HostAudioPlayer | null>(null);
	let isFullscreen = $state(false);
	let audioPlaying = $state(false);

	// Phone as remote control (works in both modes)
	let remote: RemoteScreen | null = null;
	let remoteInfo = $state<RemoteSessionInfo | null>(null);
	let remoteCount = $state(0);

	// "Visa på TV": a paired TV shows the game; this screen then works as the controller
	let tvDialogOpen = $state(false);
	const NO_TV: TvStatus = { paired: false, connected: false };
	let tvStatus = $state<TvStatus>(NO_TV);

	/** The hub can answer null (or an incomplete object); treat anything unexpected as "no TV". */
	function safeTvStatus(status: TvStatus | null | undefined): TvStatus {
		return status && typeof status === 'object'
			? { ...NO_TV, ...status, paired: status.paired === true, connected: status.connected === true }
			: { ...NO_TV };
	}
	let remoteDialogOpen = $state(false);
	let remoteBusy = $state(false);

	// ── Play mode, decided by the quiz: classic (type answers), party (parties: which song/artist,
	// four options) or trivia ──
	let partyRound = $state<PartyRound | null>(null);
	let partyLoading = $state(false);
	let partyError = $state<string | null>(null);
	const isTrivia = $derived(quiz?.kind === 'Trivia');
	const isPartyOnly = $derived(quiz?.isPartyOnly === true);
	const gameMode = $derived<LiveGameMode>(isTrivia ? 'Trivia' : isPartyOnly ? 'Party' : 'Classic');
	const isMultipleChoice = $derived(gameMode !== 'Classic');

	const flat = $derived.by<FlatQuestion[]>(() => {
		if (!quiz) return [];
		if (gameMode === 'Party') {
			// Party questions come from the server (wrong options are other songs in the quiz) and
			// skip songs without a clip, so the order is the party round's, matched by id.
			if (!partyRound) return [];
			const byId = new Map(
				quiz.sections.flatMap((section, sectionIndex) => section.questions.map((question) => [question.id, { section, sectionIndex, question }] as const))
			);
			return partyRound.questions.flatMap((q) => {
				const found = byId.get(q.questionId);
				return found ? [{ ...found, mc: { options: q.options, correctIndex: q.correctIndex, prompt: q.prompt } }] : [];
			});
		}
		return quiz.sections.flatMap((section, sectionIndex) =>
			section.questions.map((question) => {
				const options = question.options;
				const mc = gameMode === 'Trivia' && options && options.length === 4
					? { options, correctIndex: options.indexOf(question.answer), prompt: null }
					: undefined;
				return { section, sectionIndex, question, mc };
			})
		);
	});

	async function loadPartyRound() {
		if (!quizId) return;
		partyLoading = true;
		partyError = null;
		const result = await getPartyRound(quizId);
		if (result.success) {
			partyRound = result.data;
		} else {
			partyError = translateError(result.error);
		}
		partyLoading = false;
	}
	const totalQuestions = $derived(flat.length);
	/** Index (in quiz.sections) of the last round that has questions, when there are at least two. */
	const finalSectionIndex = $derived.by(() => {
		const rounds = [...new Set(flat.map((f) => f.sectionIndex))];
		return rounds.length >= 2 ? rounds[rounds.length - 1] : null;
	});
	const hasFinal = $derived(finalSectionIndex !== null);

	const isHosting = $derived(mode === 'phone' ? hostView !== null : singleState !== 'intro');
	const phase = $derived(hostView?.phase ?? null);
	const currentIndex = $derived(mode === 'phone' ? (hostView?.currentIndex ?? -1) : index);
	// Phones: the server says which question is current (by id, since party rounds skip songs).
	const current = $derived.by(() => {
		if (mode === 'phone' && hostView?.currentQuestionId) {
			const byId = flat.find((f) => f.question.id === hostView!.currentQuestionId);
			if (byId) return byId;
		}
		return currentIndex >= 0 ? (flat[currentIndex] ?? null) : null;
	});
	/** The right option on the TV: from the server in phone mode (only once revealed), locally otherwise. */
	const correctOption = $derived(
		mode === 'phone' ? (hostView?.correctOption ?? null) : current?.mc && showAnswer ? current.mc.correctIndex : null
	);
	const currentOptions = $derived(mode === 'phone' ? (hostView?.options ?? current?.mc?.options ?? null) : (current?.mc?.options ?? null));
	const currentPrompt = $derived(mode === 'phone' ? (hostView?.prompt ?? current?.mc?.prompt ?? null) : (current?.mc?.prompt ?? null));
	const tvActive = $derived(mode === 'phone' && tvStatus.paired && tvStatus.connected);
	/** The answer key the controller shows the host (the TV only shows it after the reveal). */
	const controllerQuestion = $derived.by<ControllerQuestion | null>(() => {
		if (!current) return null;
		const song = current.question.song;
		const answer = currentPrompt === 'Title' ? (song?.title ?? null) : currentPrompt === 'Artist' ? (song?.artist ?? null) : current.question.answer;
		return {
			text: currentPrompt ? null : current.question.question,
			answer,
			artist: currentPrompt ? null : (song?.artist ?? null),
			songTitle: currentPrompt ? null : (song?.title ?? null)
		};
	});
	const isQuestionStage = $derived(
		mode === 'phone'
			? phase === 'Question' || phase === 'Reveal'
			: singleState === 'playing'
	);
	const revealed = $derived(
		mode === 'phone' ? phase === 'Reveal' || phase === 'Scoreboard' || phase === 'Standings' : showAnswer
	);
	const isDecisiveStage = $derived(
		mode === 'phone' ? phase === 'Decisive' || phase === 'DecisiveReveal' : singleState === 'decisive'
	);
	const decisiveRevealed = $derived(mode === 'phone' ? phase === 'DecisiveReveal' : showDecisiveAnswer);
	const progress = $derived(
		totalQuestions > 0 ? (Math.max(0, currentIndex + 1) / totalQuestions) * 100 : 0
	);
	const joinUrl = $derived(
		liveCode && typeof window !== 'undefined' ? `${window.location.origin}/join/${liveCode}` : ''
	);
	const joinUrlLabel = $derived(joinUrl.replace(/^https?:\/\//, ''));

	/** Whether the current song has a "Gissa året" step (phone mode asks the server). */
	const currentHasYear = $derived(
		mode === 'phone'
			? (hostView?.hasYearStep ?? false)
			: guessYear && !current?.mc && eligibleYear(current?.question.song) !== null
	);
	const currentIsFinal = $derived(
		mode === 'phone'
			? (hostView?.isFinalRound ?? false)
			: doubleFinal && finalSectionIndex !== null && current?.sectionIndex === finalSectionIndex
	);
	const correctYear = $derived(
		mode === 'phone' ? (hostView?.correctYear ?? null) : currentHasYear ? (current?.question.song?.year ?? null) : null
	);
	/** Players whose year guess was closest, for the reveal ("Närmast: Anna, Bo"). */
	const closestYear = $derived.by(() => {
		if (!hostView || correctYear === null) return null;
		const guesses = hostView.results.filter((r) => r.year !== null);
		if (guesses.length === 0) return null;
		const best = Math.min(...guesses.map((r) => Math.abs((r.year ?? 0) - correctYear)));
		return {
			names: guesses.filter((r) => Math.abs((r.year ?? 0) - correctYear) === best).map((r) => r.nickname),
			diff: best
		};
	});
	/** One line under the mode on the start screen: teams and extras, so defaults are visible without opening the settings. */
	const setupSummary = $derived.by(() => {
		const parts: string[] = [];
		if (mode === 'phone' && teamMode) parts.push($t('hostIntro.teamsSummary', { values: { count: teamNames.length } }));
		const keys = activeExtraKeys(
			{ guessYear: guessYear && !isMultipleChoice, speedBonus, doubleFinal },
			{ phones: mode === 'phone', hasFinal }
		);
		parts.push(...keys.map((k) => $t(k)));
		return parts.join(' · ');
	});
	const tonight = $derived.by(() => {
		const keys = activeExtraKeys(hostView?.extras, { phones: true, hasFinal: hostView?.finalRoundStartIndex != null });
		return keys.length > 0 ? $t('extras.tonight', { values: { list: keys.map((k) => $t(k)).join(' · ') } }) : null;
	});

	onMount(async () => {
		document.addEventListener('fullscreenchange', onFullscreenChange);
		await loadQuiz();
		applySavedSetup();
		// ?resume=CODE ("Pågående spel"): take over one of your own games from another device
		const resumeCode = page.url.searchParams.get('resume');
		if (quiz && resumeCode && (await adoptOwnGame(resumeCode))) {
			resumable = true;
			await resumePhoneGame();
			return;
		}
		resumable = readHostSession() !== null;
		if (quiz && page.url.searchParams.get('mode') === 'phones') await startFromPhonesLink();
		// ?mode=single (play page → "En skärm + papper"): one shared screen, with the answer sheets up front
		else if (quiz && page.url.searchParams.get('mode') === 'single') mode = 'single';
	});

	// A phone game reaching its podium counts as a finished game on this device (install prompt)
	let finishMarked = false;
	$effect(() => {
		if (hostView?.phase === 'Finished' && !finishMarked) {
			finishMarked = true;
			markGamePlayed();
		}
	});

	/** Fetches the host key of one of the signed-in user's games and stores it like a local session. */
	async function adoptOwnGame(code: string): Promise<boolean> {
		await auth.whenReady();
		if (!auth.isAuthenticated) return false;
		const result = await getLiveGameHostAccess(code);
		if (!result.success || result.data.quizId !== quizId) {
			toast.error($t('activeGames.resumeFailed'));
			return false;
		}
		writeHostSession({ code: result.data.code, hostKey: result.data.hostKey });
		return true;
	}

	async function startFromPhonesLink() {
		autoStarting = true;
		await auth.whenReady();
		if (!auth.isAuthenticated) {
			goto(loginUrl(phonesUrl), { replaceState: true });
			return;
		}
		mode = 'phone';
		allHavePhones = true;
		if (resumable) await resumePhoneGame();
		if (!hostView) await createPhoneGame();
		autoStarting = false;
	}

	/** Applies the answers to the two "Hjälp mig välja" questions. */
	function applyAnswers() {
		if (groupSize === null || allHavePhones === null) return;
		mode = allHavePhones ? 'phone' : 'single';
		// Big groups play better in teams
		teamMode = mode === 'phone' && groupSize === 'large';
		helpApplied = true;
	}

	/** Returning hosts start with the setup they used last time in this browser. */
	function applySavedSetup() {
		const saved = readHostSetup();
		if (!saved) return;
		mode = saved.mode;
		teamMode = saved.teamMode;
		if (saved.teamNames.length >= 2) teamNames = saved.teamNames;
		guessYear = saved.guessYear;
		speedBonus = saved.speedBonus;
		doubleFinal = saved.doubleFinal;
		setupRemembered = true;
	}

	function rememberSetup() {
		writeHostSetup({ mode, teamMode, teamNames: teamNames.map((n) => n.trim()).filter(Boolean), guessYear, speedBonus, doubleFinal });
	}

	// Keep the host's screen on during a phone game (also when it's the controller for a paired TV)
	const wakeLock = createWakeLock();
	$effect(() => {
		wakeLock.set(mode === 'phone' && hostView !== null && phase !== 'Finished');
	});

	onDestroy(() => {
		wakeLock.set(false);
		if (typeof document !== 'undefined') {
			document.removeEventListener('fullscreenchange', onFullscreenChange);
		}
		connection?.stop();
		remote?.stop();
		hostAudio.stop();
	});

	// ──────────────────────────────────────────────
	// Phone mode: song autoplay and the Ready countdown
	// ──────────────────────────────────────────────

	// When the server opens a question with a song, start it on the TV. The shared audio element
	// was unlocked by the host's Start click, so this works without another tap; if the browser
	// still refuses, hostAudio.blocked shows a "tap to play" button. The clip keeps playing through
	// the reveal and stops when the standings (or anything else) come up.
	let autoplayKey: string | null = null;

	// Every view carries the server's clock: keep the countdown and the song in step with it
	$effect(() => {
		syncServerClock(hostView?.serverNow);
	});

	/**
	 * The clip to play: the game's own link (expiring links are refreshed when the game is created)
	 * in phone mode, the quiz's link otherwise.
	 */
	const currentPreviewUrl = $derived(
		mode === 'phone' && hostView?.previewUrl ? hostView.previewUrl : (current?.question.song?.previewUrl ?? null)
	);

	$effect(() => {
		if (mode !== 'phone' || !hostView) return;
		// A paired TV plays the songs; this screen stays quiet (and takes over if the TV drops)
		if (tvActive) {
			untrack(() => hostAudio.stop());
			return;
		}
		const stage = phase;
		const url = currentPreviewUrl;
		const view = hostView;
		const key = `${view.code}:${view.currentQuestionId ?? currentIndex}`;
		untrack(() => {
			if (stage === 'Question') {
				if (key !== autoplayKey && url) {
					autoplayKey = key;
					// Party: the song follows the server's clock, so it ends with the countdown
					const synced = view.mode === 'Party';
					void hostAudio.play(url, { position: synced ? () => elapsedSince(view.questionOpenedAt) : undefined });
					hostAudio.prefetch(view.nextPreviewUrl ?? flat[currentIndex + 1]?.question.song?.previewUrl);
				}
			} else if (stage !== 'Reveal' && stage !== 'Scoreboard') {
				hostAudio.stop();
			}
		});
	});

	/** 3-2-1 on the TV once the host has started the countdown (the server opens question 1). */
	let readyCount = $state<number | null>(null);
	$effect(() => {
		if (mode !== 'phone' || phase !== 'Ready' || !hostView?.countdownStarted) {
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

	const modeLabelKey = $derived(`hostStart.mode.${hostView?.mode ?? gameMode}`);
	const readyRules = $derived(
		(hostView?.mode ?? gameMode) === 'Party'
			? ['hostStart.rules.party1', 'hostStart.rules.party2', 'hostStart.rules.party3']
			: (hostView?.mode ?? gameMode) === 'Trivia'
				? ['hostStart.rules.trivia1', 'hostStart.rules.trivia2', 'hostStart.rules.trivia3']
				: ['hostStart.rules.classic1', 'hostStart.rules.classic2', 'hostStart.rules.classic3']
	);

	/** "Starta första frågan": unlock the audio inside this click, then start the countdown. */
	function startCountdown() {
		hostAudio.unlock();
		if (phase === 'Ready' && !hostView?.countdownStarted) hostInvoke('Next');
	}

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
			if (quiz.isPartyOnly) await loadPartyRound();
			teamNames = [1, 2].map((n) => $t('live.host.teamName', { values: { number: n } }));
			// One hosted session = one analytics row, regardless of participant count.
			startQuizPlay(id, 'hosted').then((r) => {
				if (r.success) {
					sessionStorage.setItem(`quiz_play_session_host_${id}`, r.data.sessionId);
				}
			});
		} else {
			error = translateError(result.error);
			errorCode = result.error.code;
		}

		isLoading = false;
	}

	// ──────────────────────────────────────────────
	// Single-screen flow
	// ──────────────────────────────────────────────

	function startSingle() {
		rememberSetup();
		index = 0;
		showAnswer = false;
		if (quizId) trackQuizStart(quizId, 'host');
		trackFunnel('host_start', { mode: 'single', play: gameMode });
		singleState = quiz && quiz.sections.length > 1 ? 'section-intro' : 'playing';
	}

	function singleNext() {
		if (!quiz) return;
		if (singleState === 'section-intro') {
			singleState = 'playing';
			return;
		}
		if (singleState === 'decisive') {
			if (!showDecisiveAnswer) showDecisiveAnswer = true;
			else finishSingle();
			return;
		}
		if (index < flat.length - 1) {
			const nextSection = flat[index + 1].sectionIndex !== flat[index].sectionIndex;
			index++;
			showAnswer = false;
			if (nextSection) singleState = 'section-intro';
		} else if (quiz.decisiveQuestion?.trim()) {
			singleState = 'decisive';
		} else {
			finishSingle();
		}
	}

	function singlePrevious() {
		if (singleState === 'decisive') {
			singleState = 'playing';
			index = flat.length - 1;
			showAnswer = true;
			return;
		}
		if (index > 0) {
			index--;
			// Earlier questions were already played - show them with the answer
			showAnswer = true;
			singleState = 'playing';
		}
	}

	function finishSingle() {
		const sessionId = sessionStorage.getItem(`quiz_play_session_host_${quizId}`);
		if (sessionId) {
			completeQuizPlay(sessionId);
			sessionStorage.removeItem(`quiz_play_session_host_${quizId}`);
		}
		exitFullscreen();
		goto(`/host/${quizId}/summary`);
	}

	// ──────────────────────────────────────────────
	// Phone mode
	// ──────────────────────────────────────────────

	function readHostSession(): { code: string; hostKey: string } | null {
		try {
			const raw = sessionStorage.getItem(hostStorageKey);
			if (raw) return JSON.parse(raw);
		} catch {
			// fall through
		}
		// A new tab (e.g. after pairing a TV from its QR code) finds the running game here
		const active = quizId ? readActiveHostGame(quizId) : null;
		return active ? { code: active.code, hostKey: active.hostKey } : null;
	}

	function writeHostSession(value: { code: string; hostKey: string } | null) {
		if (quizId) writeActiveHostGame(quizId, value);
		try {
			if (value) sessionStorage.setItem(hostStorageKey, JSON.stringify(value));
			else sessionStorage.removeItem(hostStorageKey);
		} catch {
			// ignore (private mode)
		}
	}

	function getConnection(): HubConnection {
		if (connection) return connection;
		connection = createGameConnection();
		connection.on('HostState', (view: LiveGameHostView) => {
			hostView = view;
		});
		connection.on('TvStatus', (status: TvStatus) => {
			tvStatus = safeTvStatus(status);
		});
		connection.onreconnecting(() => (connectionLost = true));
		connection.onreconnected(async () => {
			const session = readHostSession();
			if (session && connection) {
				try {
					hostView = await connection.invoke<LiveGameHostView>('HostConnect', session.code, session.hostKey);
					connectionLost = false;
					void refreshTvStatus();
				} catch {
					connectionLost = true;
				}
			}
		});
		connection.onclose(() => {
			if (hostView) connectionLost = true;
		});
		return connection;
	}

	async function connectHost(code: string, hostKey: string): Promise<boolean> {
		try {
			const conn = getConnection();
			await ensureStarted(conn);
			hostView = await conn.invoke<LiveGameHostView>('HostConnect', code, hostKey);
			liveCode = code;
			connectionLost = false;
			void refreshTvStatus();
			return true;
		} catch (err) {
			toast.error($t(hubErrorKey(err)));
			return false;
		}
	}

	async function createPhoneGame() {
		if (!quizId) return;
		isCreating = true;
		rememberSetup();
		const teams = teamMode ? teamNames.map((n) => n.trim()) : [];
		const result = await createLiveGame(quizId, teams, { guessYear, speedBonus, doubleFinal });
		if (!result.success) {
			isCreating = false;
			const key = `live.errors.${result.error.code.replace('LiveGame.', '').replace(/^./, (c) => c.toLowerCase())}`;
			const message = $t(key);
			toast.error(message === key ? translateError(result.error) : message);
			return;
		}
		writeHostSession(result.data);
		if (await connectHost(result.data.code, result.data.hostKey)) {
			trackQuizStart(quizId, 'host');
		}
		isCreating = false;
	}

	async function resumePhoneGame() {
		const session = readHostSession();
		if (!session) return;
		mode = 'phone';
		if (!(await connectHost(session.code, session.hostKey))) {
			writeHostSession(null);
			resumable = false;
		}
	}

	function startPhoneRound() {
		hostInvoke('Start');
		trackFunnel('host_start', { mode: 'phone', play: hostView?.mode ?? gameMode, players: hostView?.players.length ?? 0, teams: hostView?.teamMode ?? false });
	}

	async function refreshTvStatus() {
		if (!connection) return;
		try {
			tvStatus = safeTvStatus(await connection.invoke<TvStatus | null>('HostGetTvStatus'));
		} catch {
			tvStatus = { ...NO_TV };
		}
	}

	/** Pairs the TV showing `code`; returns an i18n error key, or null on success. */
	async function pairTv(code: string): Promise<string | null> {
		if (!connection) return 'live.errors.connectionFailed';
		try {
			tvStatus = safeTvStatus(await connection.invoke<TvStatus | null>('HostPairTv', code));
			toast.success($t('tv.dialog.pairedToast'));
			tvDialogOpen = false;
			return null;
		} catch (err) {
			return hubErrorKey(err);
		}
	}

	async function unpairTv() {
		if (!connection) return;
		try {
			tvStatus = safeTvStatus(await connection.invoke<TvStatus | null>('HostUnpairTv'));
		} catch (err) {
			toast.error($t(hubErrorKey(err)));
		}
	}

	async function hostInvoke(method: string, ...args: unknown[]) {
		if (!connection) return;
		try {
			await connection.invoke(method, ...args);
		} catch (err) {
			toast.error($t(hubErrorKey(err)));
		}
	}

	async function endPhoneGame() {
		const confirmed = await askConfirm({
			title: $t('live.host.endConfirm'),
			confirmLabel: $t('live.host.endGame'),
			destructive: true
		});
		if (!confirmed) return;
		await hostInvoke('Finish');
	}

	async function kick(playerId: string, name: string) {
		const confirmed = await askConfirm({
			title: $t('live.host.kickConfirm', { values: { name } }),
			confirmLabel: $t('live.host.kick', { values: { name } }),
			destructive: true
		});
		if (confirmed) {
			hostInvoke('Kick', playerId);
		}
	}

	// ── Final results (phone mode) ──
	const finalPodium = $derived.by<PodiumEntry[]>(() => {
		if (!hostView) return [];
		const top = hostView.teamMode
			? hostView.teams.slice(0, 3).map((team) => ({ key: team.name, name: team.name, score: team.score }))
			: [...hostView.players]
					.sort((a, b) => b.score - a.score)
					.slice(0, 3)
					.map((p) => ({ key: p.id, name: p.nickname, score: p.score }));
		return top.map((entry, i) => ({ ...entry, place: i + 1 }));
	});

	const hostShareResult = $derived<GameResult | null>(
		hostView
			? {
					kind: 'h',
					place: null,
					total: hostView.players.length,
					score: null,
					quizId: quiz?.publicationStatus === 'Approved' ? hostView.quizId : null
				}
			: null
	);

	// ── "Kör igen": the next round on the same game (players, teams and the TV stay) ──
	let nextRoundOpen = $state(false);

	async function startNextRoundWith(nextQuizId: string): Promise<boolean> {
		const session = readHostSession();
		if (!session) return false;
		const result = await startNextRound(session.code, session.hostKey, nextQuizId);
		if (!result.success) {
			toast.error(translateError(result.error));
			return false;
		}
		showFinalIntro = false;
		finalIntroSeen = false;
		trackFunnel('host_start', { mode: 'phone', play: 'next_round', players: hostView?.players.length ?? 0, teams: hostView?.teamMode ?? false });
		if (nextQuizId !== quizId) {
			// Another quiz: open its host page and take the running game along (phones and TV follow)
			writeActiveHostGame(nextQuizId, session);
			window.location.assign(`/host/${nextQuizId}?mode=phones`);
		}
		return true;
	}

	/** Song volume: on this device, and on the paired TV when one is connected. */
	function setVolume(value: number) {
		hostAudio.setVolume(value);
		if (tvStatus.paired) void hostInvoke('HostSetTvVolume', value);
	}

	// A newly paired TV starts at the host's volume
	let tvVolumeSent = false;
	$effect(() => {
		const paired = tvActive;
		if (paired && !tvVolumeSent) {
			tvVolumeSent = true;
			untrack(() => void hostInvoke('HostSetTvVolume', hostAudio.volume));
		} else if (!paired) {
			tvVolumeSent = false;
		}
	});

	function newPhoneGame() {
		showFinalIntro = false;
		finalIntroSeen = false;
		connection?.stop();
		connection = null;
		hostView = null;
		liveCode = null;
		writeHostSession(null);
		resumable = false;
	}

	async function copyJoinLink() {
		try {
			await navigator.clipboard.writeText(joinUrl);
			toast.success($t('live.host.copied'));
		} catch {
			// Clipboard blocked - the URL is visible on screen anyway
		}
	}

	// ──────────────────────────────────────────────
	// Shared controls (buttons + keyboard)
	// ──────────────────────────────────────────────

	// ── Pausa ──
	// Phone mode: the server freezes the timers and answers. One screen: a local pause of the song.
	let localPaused = $state(false);
	const isPaused = $derived(mode === 'phone' ? hostView?.paused === true : localPaused);
	const canPause = $derived(isHosting && phase !== 'Finished');

	function togglePause() {
		if (!canPause) return;
		if (mode === 'phone') {
			hostAudio.unlock();
			hostInvoke(isPaused ? 'HostResume' : 'HostPause');
		} else {
			localPaused = !localPaused;
			if (localPaused) hostAudio.pause();
		}
	}

	// The song follows the pause: stop it while paused, continue when the game goes on again
	// (party clips seek to where the server's clock says they should be).
	let pausedAudio = false;
	$effect(() => {
		const paused = isPaused;
		const resumeAt = hostView?.resumeAt ?? null;
		untrack(() => {
			if (paused) {
				if (hostAudio.playing || resumeAt) {
					pausedAudio = pausedAudio || hostAudio.playing;
					hostAudio.pause();
				}
			} else if (pausedAudio) {
				pausedAudio = false;
				if (!tvActive && (mode !== 'phone' || phase === 'Question')) void hostAudio.play();
			}
		});
	});

	function next() {
		if (isPaused) return;
		if (mode === 'phone') {
			// Every Start/Next press is a user gesture: keep the shared audio element allowed to play
			hostAudio.unlock();
			if (phase === 'Lobby') startPhoneRound();
			else if (showFinalIntro) {
				showFinalIntro = false;
				hostInvoke('Next');
			} else if (
				!finalIntroSeen &&
				!tvActive &&
				(phase === 'Reveal' || phase === 'Scoreboard' || phase === 'Standings') &&
				hostView?.finalRoundStartIndex != null &&
				hostView.finalRoundStartIndex === currentIndex + 1
			) {
				// Announce the double-points final on the TV before its first question opens,
				// so the intro doesn't eat into anyone's speed bonus.
				finalIntroSeen = true;
				showFinalIntro = true;
			} else if (phase !== 'Finished') hostInvoke('Next');
		} else {
			singleNext();
		}
	}

	// ── Leaderboard between questions ──
	// The server shows it after each revealed question (not after the last). It moves on by itself
	// after a few seconds; Nästa skips it. The next question's timer starts only when it opens.
	const STANDINGS_SECONDS = 5;

	$effect(() => {
		if (mode !== 'phone' || phase !== 'Standings' || showFinalIntro || isPaused) return;
		const index = currentIndex;
		const timer = setTimeout(() => {
			if (hostView?.phase === 'Standings' && hostView.currentIndex === index && !showFinalIntro) next();
		}, STANDINGS_SECONDS * 1000);
		return () => clearTimeout(timer);
	});

	const standingsEntries = $derived.by<StandingsEntry[]>(() => {
		if (!hostView) return [];
		return hostView.teamMode
			? hostView.teams.map((team) => ({
					key: `team:${team.name}`,
					name: team.name,
					score: team.score,
					rank: team.rank,
					previousRank: team.previousRank,
					lastPoints: team.lastQuestionPoints
				}))
			: hostView.players.map((p) => ({
					key: p.id,
					name: p.nickname,
					detail: p.team,
					score: p.score,
					rank: p.rank,
					previousRank: p.previousRank,
					lastPoints: p.lastQuestionPoints
				}));
	});

	function previous() {
		if (isPaused) return;
		if (mode === 'phone' && showFinalIntro) {
			showFinalIntro = false;
			finalIntroSeen = false;
		} else if (mode === 'phone') hostInvoke('Previous');
		else singlePrevious();
	}

	function reveal() {
		if (isPaused) return;
		if (mode === 'phone') {
			if (phase === 'Question' || phase === 'Decisive') hostInvoke('Reveal');
		} else if (singleState === 'playing') {
			showAnswer = true;
		} else if (singleState === 'decisive') {
			showDecisiveAnswer = true;
		}
	}

	async function toggleFullscreen() {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await document.documentElement.requestFullscreen();
		} catch {
			// Fullscreen not allowed (e.g. iOS Safari) - ignore
		}
	}

	function exitFullscreen() {
		if (typeof document !== 'undefined' && document.fullscreenElement) {
			document.exitFullscreen().catch(() => {});
		}
	}

	function onFullscreenChange() {
		isFullscreen = !!document.fullscreenElement;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!isHosting || event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
		// Let Enter/Space activate a focused button normally
		if ((event.key === 'Enter' || event.key === ' ') && target?.closest('button, a')) return;

		switch (event.key) {
			case ' ':
				event.preventDefault();
				// On the lobby and Ready screens Space starts, like the big button
				if (mode === 'phone' && (phase === 'Lobby' || phase === 'Ready')) next();
				else player?.toggle();
				break;
			case 'r':
			case 'R':
			case 'Enter':
				event.preventDefault();
				reveal();
				break;
			case 'ArrowRight':
				event.preventDefault();
				next();
				break;
			case 'ArrowLeft':
				event.preventDefault();
				previous();
				break;
			case 'f':
			case 'F':
				event.preventDefault();
				toggleFullscreen();
				break;
			case 'p':
			case 'P':
				if (canPause) {
					event.preventDefault();
					togglePause();
				}
				break;
			case 's':
			case 'S':
				if (mode === 'phone' && (phase === 'Question' || phase === 'Reveal')) {
					event.preventDefault();
					hostInvoke('ShowScoreboard');
				}
				break;
		}
	}

	function exitHosting() {
		exitFullscreen();
		goto(`/quiz/${quizId}?preview=1`);
	}

	// ──────────────────────────────────────────────
	// Phone as remote control
	// ──────────────────────────────────────────────

	function getRemote(): RemoteScreen {
		remote ??= new RemoteScreen({
			onCommand: handleRemoteCommand,
			onRemoteCount: (count) => {
				if (count > remoteCount) {
					toast.success($t('remote.toast.connected'));
					remoteDialogOpen = false;
				}
				remoteCount = count;
			}
		});
		return remote;
	}

	async function openRemoteDialog() {
		remoteDialogOpen = true;
		remoteBusy = true;
		try {
			remoteInfo = await getRemote().open();
			remoteCount = remoteInfo.remoteCount;
		} catch (err) {
			remoteDialogOpen = false;
			toast.error($t(hubErrorKey(err)));
		} finally {
			remoteBusy = false;
		}
	}

	async function refreshRemoteCode() {
		remoteBusy = true;
		try {
			remoteInfo = await getRemote().refreshToken();
		} catch (err) {
			toast.error($t(hubErrorKey(err)));
		} finally {
			remoteBusy = false;
		}
	}

	async function disconnectRemotes() {
		remoteBusy = true;
		try {
			await remote?.disconnectRemotes();
			remoteCount = 0;
			toast.success($t('remote.toast.disconnected'));
		} catch (err) {
			toast.error($t(hubErrorKey(err)));
		} finally {
			remoteBusy = false;
		}
	}

	/** Remote buttons run exactly what the keyboard shortcuts run, in both modes. */
	function handleRemoteCommand(command: RemoteCommand) {
		switch (command) {
			case 'start':
				if (!isHosting && mode === 'single') startSingle();
				else if (mode === 'phone' && phase === 'Lobby') startPhoneRound();
				else if (mode === 'phone' && phase === 'Ready') next();
				break;
			case 'next':
				if (isHosting) next();
				else if (mode === 'single') startSingle();
				break;
			case 'previous':
				if (isHosting) previous();
				break;
			case 'reveal':
				if (isHosting) reveal();
				break;
			case 'togglePlay':
				if (isHosting) player?.toggle();
				break;
			case 'scoreboard':
				if (mode === 'phone' && (phase === 'Question' || phase === 'Reveal')) hostInvoke('ShowScoreboard');
				break;
			case 'pause':
				if (!isPaused) togglePause();
				break;
			case 'resume':
				if (isPaused) togglePause();
				break;
			case 'volumeUp':
				setVolume(Math.round(Math.min(1, hostAudio.volume + 0.1) * 10) / 10);
				break;
			case 'volumeDown':
				setVolume(Math.round(Math.max(0, hostAudio.volume - 0.1) * 10) / 10);
				break;
		}
	}

	const remoteStage = $derived.by(() => {
		if (!isHosting) return 'intro';
		if (mode === 'phone') return phase;
		if (singleState === 'playing') return showAnswer ? 'reveal' : 'question';
		return singleState;
	});

	// Mirror what the screen shows to the paired phone (the host's own device, so answers are fine)
	$effect(() => {
		if (!remoteInfo || !quiz) return;
		const decisive = isDecisiveStage;
		getRemote().updateStatus({
			quizTitle: quiz.title,
			mode,
			stage: remoteStage,
			sectionTitle: decisive ? null : (current?.section.title ?? null),
			questionNumber: current && !decisive ? currentIndex + 1 : null,
			totalQuestions,
			isPlaying: audioPlaying,
			volume: hostAudio.volume,
			paused: isPaused,
			revealed: decisive ? decisiveRevealed : revealed,
			songTitle: decisive ? null : (current?.question.song?.title ?? null),
			songArtist: decisive ? null : (current?.question.song?.artist ?? null),
			answer: decisive
				? (quiz.decisiveAnswer ?? null)
				: current?.mc
					? (current.mc.options[current.mc.correctIndex] ?? null)
					: (current?.question.answer ?? null),
			canGoPrevious: isHosting && (mode === 'phone' ? currentIndex > 0 || phase === 'Ready' : index > 0 || singleState === 'decisive'),
			canGoNext: isHosting ? phase !== 'Finished' : mode === 'single',
			// The remote is the host's own phone, so time away belongs there even when hidden on the TV
			away:
				mode === 'phone' && hostView
					? hostView.players.map((p) => ({
							nickname: p.nickname,
							totalSeconds: p.awaySecondsTotal,
							questionSeconds: p.awaySecondsThisQuestion,
							isAwayNow: p.isAwayNow
						}))
					: null
		});
	});

	const shortcuts = [
		{ keys: 'Space', label: 'live.host.shortcuts.playPause' },
		{ keys: 'R / Enter', label: 'live.host.shortcuts.reveal' },
		{ keys: '→', label: 'live.host.shortcuts.next' },
		{ keys: '←', label: 'live.host.shortcuts.previous' },
		{ keys: 'S', label: 'live.host.shortcuts.scoreboard' },
		{ keys: 'P', label: 'live.host.shortcuts.pause' },
		{ keys: 'F', label: 'live.host.shortcuts.fullscreen' }
	];
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isPaused && isHosting && !tvActive}
	<PauseOverlay size="host" resumeAt={mode === 'phone' ? (hostView?.resumeAt ?? null) : null}>
		{#snippet actions()}
			{#if !hostView?.resumeAt}
				<Button size="lg" class="h-14 px-10 text-lg" onclick={togglePause}>
					<PlayIcon class="mr-2 size-5" />{$t('pause.resume')}
				</Button>
			{/if}
		{/snippet}
	</PauseOverlay>
{/if}

<TvHelpDialog bind:open={tvHelpOpen} />

<RemoteControlDialog
	bind:open={remoteDialogOpen}
	info={remoteInfo}
	{remoteCount}
	busy={remoteBusy}
	onRefresh={refreshRemoteCode}
	onDisconnect={disconnectRemotes}
/>

<TvPairDialog bind:open={tvDialogOpen} status={tvStatus} onPair={pairTv} onUnpair={unpairTv} />
{#if quiz}
	<NextRoundDialog bind:open={nextRoundOpen} currentQuizId={quizId ?? ""} currentTitle={quiz.title} onStart={startNextRoundWith} />
{/if}

<svelte:head>
	<title>{quiz?.title ? $t('host.pageTitle', { values: { title: quiz.title } }) : $t('host.pageTitleLoading')}</title>
</svelte:head>

<div class="min-h-dvh bg-background">
	{#if !isHosting}
		<header class="border-b">
			<div class="container flex h-14 items-center">
				<a href="/" class="flex items-center" aria-label={$t('common.brand')}>
					<Logo class="h-8 w-auto" label="" />
				</a>
			</div>
		</header>
	{/if}

	{#if isLoading}
		<main id="main-content" class="container py-8">
			<Card.Root class="mx-auto max-w-3xl">
				<Card.Header>
					<Skeleton class="mb-2 h-8 w-3/4" />
					<Skeleton class="h-4 w-full" />
				</Card.Header>
				<Card.Content>
					<Skeleton class="h-32 w-full" />
				</Card.Content>
			</Card.Root>
		</main>
	{:else if error || !quiz}
		<main id="main-content" class="container py-8">
			<ErrorState
				kind={hostErrorKind}
				title={hostErrorKind === 'not-found' ? $t('host.notFound.title') : undefined}
				message={hostErrorKind === 'generic' ? error : null}
				onRetry={loadQuiz}
				backHref="/explore"
				backLabel={$t('ux.quizPage.exploreOthers')}
			/>
		</main>
	{:else if !isHosting && autoStarting}
		<main id="main-content" class="container py-8">
			<div class="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
				<Loader2 class="size-10 animate-spin text-primary" />
				<p class="text-lg font-semibold">{$t('live.host.creating')}</p>
			</div>
		</main>
	{:else if !isHosting}
		<!-- ───────────── Intro / setup ───────────── -->
		<main id="main-content" class="container py-8">
			<Card.Root class="mx-auto max-w-3xl">
				<Card.Header class="text-center">
					<h1 class="text-2xl font-semibold leading-tight">{quiz.title}</h1>
					{#if quiz.description}
						<Card.Description class="text-base">{quiz.description}</Card.Description>
					{/if}
					<div class="mt-3 flex justify-center gap-2">
						<Badge variant="secondary">
							{isTrivia ? $t('mc.questionCount', { values: { count: totalQuestions } }) : $t('ux.quizPage.songs', { values: { count: totalQuestions } })}
						</Badge>
					</div>
				</Card.Header>
				<Card.Content class="space-y-5">
					{@render playModeSettings()}

					<!-- One screen: how it works, one big Start. Everything else is in "Fler inställningar". -->
					{@const ModeIcon = mode === 'phone' ? Smartphone : Monitor}
					<div class="flex items-start gap-3 rounded-xl bg-muted/50 p-4">
						<ModeIcon class="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
						<div class="min-w-0 space-y-1">
							<p class="font-semibold">{mode === 'phone' ? $t('flow.host.phoneRecTitle') : $t('flow.host.singleRecTitle')}</p>
							<p class="text-sm text-muted-foreground">{mode === 'phone' ? $t('flow.host.phoneRecBody') : $t('flow.host.singleRecBody')}</p>
							{#if setupSummary}
								<p class="text-sm text-muted-foreground">{setupSummary}</p>
							{/if}
							{#if setupRemembered}
								<p class="text-xs text-muted-foreground">{$t('hostIntro.remembered')}</p>
							{/if}
						</div>
					</div>

					<div class="flex flex-col items-center gap-3">
						<div class="flex w-full flex-col justify-center gap-3 sm:flex-row">
							{#if mode === 'single'}
								<!-- Paper play: print the answer sheets first, then start on the shared screen -->
								<Button size="lg" variant="outline" class="h-14 gap-2 px-8 text-lg" href="/quizzes/{quizId}/print">
									<Printer class="h-5 w-5" aria-hidden="true" />
									{$t('flow.host.printSheets')}
								</Button>
								<Button size="lg" class="h-14 px-12 text-lg" onclick={startSingle} disabled={totalQuestions === 0 || partyLoading}>
									<Play class="mr-2 h-5 w-5" />
									{$t('flow.host.start')}
								</Button>
							{:else if auth.isAuthenticated}
								{#if quizId && !resumable}
									<ActiveGamesCard {quizId} compact />
								{/if}
								{#if resumable}
									<Button size="lg" variant="outline" class="h-14 px-8 text-lg" onclick={resumePhoneGame}>
										{$t('live.host.resume')}
									</Button>
								{/if}
								<Button size="lg" class="h-14 px-12 text-lg" onclick={createPhoneGame} disabled={isCreating || totalQuestions === 0 || partyLoading}>
									<Play class="mr-2 h-5 w-5" />
									{isCreating ? $t('live.host.creating') : $t('flow.host.start')}
								</Button>
							{:else}
								<Button size="lg" class="h-14 px-10 text-lg" href={loginUrl(phonesUrl)}>
									{$t('flow.host.loginAndStart')}
								</Button>
							{/if}
						</div>
						{#if mode === 'phone' && !auth.isAuthenticated}
							<p class="text-center text-sm text-muted-foreground">{$t('live.host.phoneLoginRequired')}</p>
						{/if}
						<Button variant="link" size="sm" onclick={() => (tvHelpOpen = true)}>
							<Tv class="mr-1.5 size-4" aria-hidden="true" />
							{$t('tvHelp.link')}
						</Button>
					</div>

					<Collapsible.Root bind:open={moreSettingsOpen} class="rounded-xl border">
						<Collapsible.Trigger class="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
							<SlidersHorizontal class="size-5 shrink-0 text-primary" aria-hidden="true" />
							<span class="min-w-0 flex-1">
								<span class="block font-semibold">{$t('hostIntro.moreSettings')}</span>
								<span class="block text-sm text-muted-foreground">{$t('hostIntro.moreSettingsHint')}</span>
							</span>
							<ChevronDown class="size-5 shrink-0 text-muted-foreground transition-transform {moreSettingsOpen ? 'rotate-180' : ''}" aria-hidden="true" />
						</Collapsible.Trigger>
						<Collapsible.Content>
							<div class="space-y-5 border-t p-4">
								<!-- Hjälp mig välja: two questions set the mode and teams -->
								<div class="space-y-4 rounded-xl bg-muted/40 p-4">
									<div>
										<p class="font-semibold">{$t('hostIntro.helpTitle')}</p>
										<p class="text-sm text-muted-foreground">{$t('hostIntro.helpHint')}</p>
									</div>
									<div class="space-y-2">
										<p id="host-q-size" class="text-sm font-medium">{$t('flow.host.sizeQuestion')}</p>
										<ToggleGroup.Root
											type="single"
											variant="outline"
											class="w-full"
											aria-labelledby="host-q-size"
											value={groupSize ?? ''}
											onValueChange={(v) => {
												if (v) {
													groupSize = v as GroupSize;
													applyAnswers();
												}
											}}
										>
											{#each [['small', 'flow.host.sizeSmall'], ['medium', 'flow.host.sizeMedium'], ['large', 'flow.host.sizeLarge']] as [value, label] (value)}
												<ToggleGroup.Item {value} class="h-10 flex-1 data-[state=on]:bg-primary/10 aria-pressed:bg-primary/10 data-[state=on]:font-semibold data-[state=on]:text-primary">{$t(label)}</ToggleGroup.Item>
											{/each}
										</ToggleGroup.Root>
									</div>
									<div class="space-y-2">
										<p id="host-q-phones" class="text-sm font-medium">{$t('flow.host.phonesQuestion')}</p>
										<ToggleGroup.Root
											type="single"
											variant="outline"
											class="w-full"
											aria-labelledby="host-q-phones"
											value={allHavePhones === null ? '' : allHavePhones ? 'yes' : 'no'}
											onValueChange={(v) => {
												if (v) {
													allHavePhones = v === 'yes';
													applyAnswers();
												}
											}}
										>
											<ToggleGroup.Item value="yes" class="h-10 flex-1 data-[state=on]:bg-primary/10 aria-pressed:bg-primary/10 data-[state=on]:font-semibold data-[state=on]:text-primary">{$t('flow.host.yes')}</ToggleGroup.Item>
											<ToggleGroup.Item value="no" class="h-10 flex-1 data-[state=on]:bg-primary/10 aria-pressed:bg-primary/10 data-[state=on]:font-semibold data-[state=on]:text-primary">{$t('flow.host.no')}</ToggleGroup.Item>
										</ToggleGroup.Root>
									</div>
									{#if helpApplied}
										<p class="text-sm text-primary" aria-live="polite">{$t('hostIntro.helpApplied')}</p>
									{/if}
								</div>

								<fieldset>
									<legend class="mb-3 font-semibold">{$t('hostIntro.modeTitle')}</legend>
									<div class="grid gap-3 sm:grid-cols-2">
										{#each [
											{ value: 'phone' as Mode, icon: Smartphone, title: 'live.host.phoneTitle', description: 'live.host.phoneDescription' },
											{ value: 'single' as Mode, icon: Monitor, title: 'live.host.singleTitle', description: 'live.host.singleDescription' }
										] as option (option.value)}
											<button
												type="button"
												class="flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring {mode === option.value ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}"
												aria-pressed={mode === option.value}
												onclick={() => (mode = option.value)}
											>
												<option.icon class="mt-0.5 size-6 shrink-0 text-primary" />
												<span>
													<span class="block font-semibold">{$t(option.title)}</span>
													<span class="block text-sm text-muted-foreground">{$t(option.description)}</span>
												</span>
											</button>
										{/each}
									</div>
								</fieldset>

								{#if mode === 'phone'}
									<div class="rounded-xl border p-4">
										{@render teamSettings()}
									</div>
								{:else}
									<p class="flex items-start gap-2 text-sm text-muted-foreground"><Users class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />{$t('flow.host.teamsPaper')}</p>
								{/if}

								{@render extrasSettings()}

								<div class="flex flex-col items-center gap-2 rounded-xl border p-4 text-center sm:flex-row sm:text-left">
									<Printer class="size-5 shrink-0 text-primary" aria-hidden="true" />
									<p class="flex-1 text-sm text-muted-foreground">{$t('print.sheetHint')}</p>
									<Button variant="outline" size="sm" href="/quizzes/{quizId}/print">{$t('flow.host.printSheets')}</Button>
								</div>

								<div class="flex flex-col items-center gap-2 rounded-xl border p-4 text-center sm:flex-row sm:text-left">
									<Gamepad2 class="size-5 shrink-0 text-primary" aria-hidden="true" />
									<p class="flex-1 text-sm text-muted-foreground">{$t('remote.intro.hint')}</p>
									<Button variant="outline" size="sm" onclick={openRemoteDialog}>
										{remoteCount > 0 ? $t('remote.connectedShort') : $t('remote.useButton')}
									</Button>
								</div>

								<Accordion.Root type="single" class="rounded-xl border px-3 text-sm">
									<Accordion.Item value="shortcuts" class="border-b-0">
										<Accordion.Trigger class="items-center gap-2 hover:no-underline">
											<span class="flex items-center gap-2"><Keyboard class="size-4" />{$t('live.host.shortcutsTitle')}</span>
										</Accordion.Trigger>
										<Accordion.Content>
											<dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
												{#each shortcuts as shortcut (shortcut.keys)}
													<dt><kbd class="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{shortcut.keys}</kbd></dt>
													<dd class="text-muted-foreground">{$t(shortcut.label)}</dd>
												{/each}
											</dl>
										</Accordion.Content>
									</Accordion.Item>
								</Accordion.Root>
							</div>
						</Collapsible.Content>
					</Collapsible.Root>
				</Card.Content>
			</Card.Root>
		</main>
	{:else}
		<!-- ───────────── Hosting (room-readable) ───────────── -->
		<div class="flex min-h-dvh flex-col">
			<div class="flex items-center gap-3 border-b px-4 py-2 md:px-8">
				<span class="min-w-0 flex-1 truncate font-semibold">{quiz.title}</span>
				{#if mode === 'phone' && liveCode}
					<Badge variant="secondary" class="shrink-0 gap-1">
						<Smartphone class="size-3" />
						<span class="font-mono tracking-widest">{liveCode}</span>
					</Badge>
				{/if}
				{#if connectionLost}
					<Badge variant="destructive" class="shrink-0 gap-1" role="status">
						<WifiOff class="size-3" />
						{$t('live.host.connectionLost')}
					</Badge>
				{/if}
				{#if mode === 'phone' && tvStatus.paired && !tvStatus.connected}
					<Badge variant="destructive" class="shrink-0 gap-1" role="status">
						<Tv class="size-3" />
						{$t('tv.host.disconnected')}
					</Badge>
				{/if}
				{#if isPaused}
					<Badge variant="secondary" class="shrink-0 gap-1" role="status">
						<Pause class="size-3" />
						{$t('pause.pausedBadge')}
					</Badge>
				{/if}
				<div class="ml-auto flex shrink-0 items-center gap-1">
					{#if canPause}
						<Tip content={isPaused ? $t('pause.resumeTip') : $t('pause.pauseTip')}>
							<Button
								variant={isPaused ? 'default' : 'ghost'}
								size="sm"
								onclick={togglePause}
								aria-label={isPaused ? $t('pause.resume') : $t('pause.pause')}
								aria-pressed={isPaused}
							>
								{#if isPaused}<PlayIcon class="size-4" />{:else}<Pause class="size-4" />{/if}
								<span class="hidden md:inline">{isPaused ? $t('pause.resume') : $t('pause.pause')}</span>
							</Button>
						</Tip>
					{/if}
					<VolumeControl value={hostAudio.volume} onchange={setVolume} tv={tvActive} />
					{#if mode === 'phone' && hostView}
						<Tip content={tvStatus.paired ? $t('tv.host.pairedTip') : $t('tv.host.showOnTv')}>
							<Button
								variant={tvStatus.paired ? 'secondary' : 'ghost'}
								size="sm"
								onclick={() => (tvDialogOpen = true)}
								aria-label={tvStatus.paired ? $t('tv.host.pairedTip') : $t('tv.host.showOnTv')}
							>
								<Tv class="size-4 {tvStatus.paired && tvStatus.connected ? 'text-primary' : ''}" />
								<span class="hidden md:inline">{tvStatus.paired ? $t('tv.host.pairedShort') : $t('tv.host.showOnTv')}</span>
							</Button>
						</Tip>
					{/if}
					<Tip content={remoteCount > 0 ? $t('remote.connectedShort') : $t('remote.useButton')}>
						<Button
							variant={remoteCount > 0 ? 'secondary' : 'ghost'}
							size="sm"
							onclick={openRemoteDialog}
							aria-label={remoteCount > 0 ? $t('remote.connectedShort') : $t('remote.useButton')}
						>
							<Gamepad2 class="size-4 {remoteCount > 0 ? 'text-primary' : ''}" />
							<span class="hidden md:inline">{remoteCount > 0 ? $t('remote.connectedShort') : $t('remote.toolbarButton')}</span>
						</Button>
					</Tip>
					<Tip content={isFullscreen ? $t('live.host.exitFullscreen') : $t('live.host.fullscreen')}>
						<Button
							variant="ghost"
							size="icon"
							onclick={toggleFullscreen}
							aria-label={isFullscreen ? $t('live.host.exitFullscreen') : $t('live.host.fullscreen')}
						>
							{#if isFullscreen}<Minimize class="size-5" />{:else}<Maximize class="size-5" />{/if}
						</Button>
					</Tip>
					{#if mode === 'phone' && phase !== 'Finished'}
						<Tip content={$t('live.host.endGame')}>
							<Button variant="ghost" size="sm" onclick={endPhoneGame} aria-label={$t('live.host.endGame')}>
								<X class="size-5 sm:hidden" aria-hidden="true" />
								<span class="hidden sm:inline">{$t('live.host.endGame')}</span>
							</Button>
						</Tip>
					{:else}
						<Tip content={$t('live.host.exit')}>
							<Button variant="ghost" size="icon" onclick={exitHosting} aria-label={$t('live.host.exit')}>
								<X class="size-5" />
							</Button>
						</Tip>
					{/if}
				</div>
			</div>

			{#if currentIndex >= 0 && (isQuestionStage || phase === 'Scoreboard' || phase === 'Standings')}
				<Progress
					value={Math.round(progress)}
					class="h-2 rounded-none"
					aria-label={$t('host.game.questionOf', { values: { current: currentIndex + 1, total: totalQuestions } })}
				/>
			{/if}

			<div class="flex flex-1 flex-col gap-6 p-4 md:p-8 {mode === 'phone' && phase !== 'Lobby' && phase !== 'Ready' && phase !== 'Finished' ? 'lg:grid lg:grid-cols-[1fr_22rem]' : ''}">
				<main id="main-content" class="flex min-w-0 flex-1 flex-col">
					{#if tvActive && hostView && phase !== 'Finished'}
						<TvControllerPanel
							view={hostView}
							quizTitle={quiz.title}
							question={controllerQuestion}
							onNext={next}
							onPrevious={previous}
							onReveal={reveal}
							onStartCountdown={startCountdown}
							onShowScoreboard={() => hostInvoke('ShowScoreboard')}
							onOpenTv={() => (tvDialogOpen = true)}
							paused={isPaused}
							onTogglePause={togglePause}
						/>
					{:else if mode === 'phone' && phase === 'Lobby' && hostView}
						<!-- Lobby: join instructions -->
						<div class="grid flex-1 items-center gap-8 lg:grid-cols-[auto_1fr]">
							<div class="flex flex-col items-center gap-4 text-center">
								<JoinQrCode url={joinUrl} class="size-56 md:size-72" />
								<div class="flex flex-wrap justify-center gap-2">
									<Button variant="outline" size="sm" onclick={copyJoinLink}>
										<Copy class="mr-2 size-4" />
										{$t('live.host.copyLink')}
									</Button>
									<Button variant="outline" size="sm" onclick={() => (tvDialogOpen = true)}>
										<Tv class="mr-2 size-4" />
										{$t('tv.host.showOnTv')}
									</Button>
								</div>
							</div>
							<div class="space-y-6 text-center lg:text-left">
								<p class="text-[clamp(1.25rem,2.5vw,2rem)] text-muted-foreground">
									{$t('live.host.joinAt', { values: { url: joinUrlLabel.replace(/\/[A-Z0-9]{6}$/, '') } })}
								</p>
								<p class="font-mono text-[clamp(3.5rem,10vw,9rem)] font-extrabold leading-none tracking-[0.15em] text-primary">
									{liveCode}
								</p>
								<p class="text-muted-foreground">{$t('live.host.orScan')}</p>
								{#if tonight}
									<p class="mx-auto flex w-fit items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-lg font-medium text-primary lg:mx-0">
										<Sparkles class="size-5" aria-hidden="true" />{tonight}
									</p>
								{/if}
								<div>
									<p class="mb-3 flex items-center justify-center gap-2 text-lg font-semibold lg:justify-start">
										<Users class="size-5" />
										{$t('live.host.playersJoined', { values: { count: hostView.players.length } })}
									</p>
									{#if hostView.players.length === 0}
										<p class="animate-pulse text-muted-foreground motion-reduce:animate-none">{$t('live.host.waitingForPlayers')}</p>
									{:else}
										<ul class="flex flex-wrap justify-center gap-2 lg:justify-start">
											{#each hostView.players as p (p.id)}
												<li class="flex items-center gap-1 rounded-full bg-secondary py-1 pl-3 pr-1 text-lg">
													{p.nickname}
													{#if p.team}<span class="text-sm text-muted-foreground">· {p.team}</span>{/if}
													<button
														type="button"
														class="ml-1 rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
														aria-label={$t('live.host.kick', { values: { name: p.nickname } })}
														onclick={() => kick(p.id, p.nickname)}
													>
														<X class="size-4" />
													</button>
												</li>
											{/each}
										</ul>
									{/if}
								</div>
								<Button size="lg" class="h-14 px-10 text-lg" onclick={next} disabled={hostView.players.length === 0}>
									<Play class="mr-2 size-5" />
									{$t('live.host.start')}
								</Button>
								<div class="flex flex-col items-center gap-3 rounded-xl border border-dashed p-4 sm:flex-row lg:max-w-xl">
									<Gamepad2 class="size-6 shrink-0 text-primary" />
									<div class="flex-1 text-center sm:text-left">
										<p class="font-semibold">{$t('flow.host.remoteTitle')}</p>
										<p class="text-sm text-muted-foreground">{$t('flow.host.remoteBody')}</p>
									</div>
									<Button variant={remoteCount > 0 ? 'secondary' : 'outline'} onclick={openRemoteDialog}>
										{remoteCount > 0 ? $t('remote.connectedShort') : $t('flow.host.remoteButton')}
									</Button>
								</div>
								<Button variant="link" size="sm" class="px-0" onclick={() => (tvHelpOpen = true)}>
									<Tv class="mr-1.5 size-4" aria-hidden="true" />
									{$t('tvHelp.link')}
								</Button>
							</div>
						</div>
					{:else if mode === 'phone' && phase === 'Ready' && hostView}
						{@render readyScreen()}
					{:else if mode === 'phone' && showFinalIntro}
						{@render finalIntro()}
					{:else if mode === 'single' && singleState === 'section-intro' && current}
						<div class="flex flex-1 flex-col items-center justify-center gap-6 text-center">
							<Badge variant="outline" class="px-3 py-1 text-base">
								{$t('host.sectionIntro.title', { values: { number: current.sectionIndex + 1, total: quiz.sections.length } })}
							</Badge>
							{#if currentIsFinal}
								<p class="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-[clamp(1.25rem,2.5vw,2rem)] font-extrabold text-primary-foreground">
									<Flame class="size-7" aria-hidden="true" />{$t('extras.finalIntro.title')}
								</p>
							{/if}
							<h1 class="text-[clamp(2.5rem,7vw,6rem)] font-extrabold leading-tight tracking-tight">{current.section.title}</h1>
							<p class="text-xl text-muted-foreground">
								{$t('host.sectionIntro.questionCount', { values: { count: current.section.questions.length } })}
							</p>
							<div class="flex gap-3">
								{#if index > 0}
									<Button size="lg" variant="outline" class="h-14 px-6 text-lg" onclick={previous}>
										<ChevronLeft class="mr-1 size-5" />
										{$t('live.host.previous')}
									</Button>
								{/if}
								<Button size="lg" class="h-14 px-10 text-lg" onclick={next}>
									<Play class="mr-2 size-5" />
									{$t('host.sectionIntro.startButton')}
								</Button>
							</div>
						</div>
					{:else if isQuestionStage && current}
						<!-- Question / reveal -->
						<div class="flex flex-1 flex-col gap-6">
							<div class="flex flex-wrap items-center gap-3 text-lg text-muted-foreground">
								<span class="font-semibold text-foreground">
									{$t('host.game.questionOf', { values: { current: currentIndex + 1, total: totalQuestions } })}
								</span>
								<span aria-hidden="true">·</span>
								<span>{current.section.title}</span>
								{#if currentIsFinal}
									<Badge class="px-3 py-1 text-base font-bold">{$t('extras.finalBadge')}</Badge>
								{/if}
								{#if mode === 'phone' && hostView && !revealed}
									<Badge variant="secondary" class="ml-auto text-base">
										{$t('live.host.answeredCount', { values: { answered: hostView.answeredCount, total: hostView.players.length } })}
									</Badge>
								{/if}
							</div>

							<div class="flex flex-1 flex-col justify-center gap-8">
								{#if currentOptions}
									{@render mcQuestion(currentOptions)}
								{:else if !revealed}
									<div class="flex flex-col items-center gap-8 md:flex-row md:items-center">
										<HostAudioPlayer bind:this={player} previewUrl={currentPreviewUrl} onPlayingChange={(p) => (audioPlaying = p)} />
										<div class="min-w-0 flex-1 space-y-6 text-center md:text-left">
											<div>
												<p class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{$t('live.host.artistLabel')}</p>
												<p class="text-[clamp(1.5rem,3.5vw,3rem)] font-bold leading-tight">{$t('host.game.artistQuestion')}</p>
											</div>
											<div>
												<p class="text-sm font-semibold uppercase tracking-wider text-primary">{$t('live.host.questionLabel')}</p>
												<p class="text-[clamp(1.75rem,4.5vw,4.5rem)] font-extrabold leading-tight">{current.question.question}</p>
											</div>
											{#if currentHasYear}
												<p class="flex items-center justify-center gap-2 text-[clamp(1.25rem,2.5vw,2.25rem)] font-bold text-primary md:justify-start">
													<CalendarDays class="size-8" aria-hidden="true" />{$t('extras.yearPrompt')}
												</p>
											{/if}
										</div>
									</div>
								{:else}
									<div class="space-y-8 text-center md:text-left">
										<div>
											<p class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{$t('live.host.revealedArtist')}</p>
											<p class="text-[clamp(2rem,5vw,4.5rem)] font-extrabold leading-tight text-primary">
												{current.question.song?.artist ?? '–'}
											</p>
										</div>
										<div>
											<p class="text-[clamp(1.1rem,2vw,1.75rem)] font-medium text-muted-foreground">{current.question.question}</p>
											<p class="text-[clamp(2.5rem,7vw,6.5rem)] font-extrabold leading-none text-primary">{current.question.answer}</p>
										</div>
										{#if correctYear !== null}
											<div>
												<p class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{$t('extras.yearLabel')}</p>
												<p class="text-[clamp(2rem,5vw,4.5rem)] font-extrabold leading-none tabular-nums text-primary">{correctYear}</p>
												{#if closestYear}
													<p class="mt-2 text-xl text-muted-foreground">
														{$t('extras.closest', { values: { names: closestYear.names.join(', ') } })}
														· {closestYear.diff === 0 ? $t('extras.yearResult.exact') : $t('extras.yearResult.off', { values: { diff: closestYear.diff } })}
													</p>
												{/if}
											</div>
										{/if}
										{#if current.question.song}
											<div class="flex flex-col items-center gap-4 md:flex-row">
												<HostAudioPlayer bind:this={player} previewUrl={currentPreviewUrl} onPlayingChange={(p) => (audioPlaying = p)} />
												<p class="text-xl text-muted-foreground">
													<span class="font-semibold text-foreground">{current.question.song.title}</span>
													· {current.question.song.album} ({current.question.song.year})
												</p>
											</div>
										{/if}
									</div>
								{/if}
							</div>

							{@render controls()}
						</div>
					{:else if mode === 'phone' && phase === 'Standings' && hostView}
						<div class="flex flex-1 flex-col gap-6">
							<h1 class="text-center text-[clamp(2rem,5vw,4rem)] font-extrabold">{$t('standings.title')}</h1>
							{#key currentIndex}
								<StandingsBoard
									entries={standingsEntries}
									label={hostView.teamMode ? $t('standings.teamsLabel') : $t('standings.playersLabel')}
								/>
							{/key}
							<p class="text-center text-muted-foreground">{$t('standings.nextSoon')}</p>
							{@render controls()}
						</div>
					{:else if mode === 'phone' && phase === 'Scoreboard' && hostView}
						<div class="flex flex-1 flex-col gap-6">
							<h1 class="text-center text-[clamp(2rem,5vw,4rem)] font-extrabold">{$t('live.host.scoreboard')}</h1>
							{@render bigScoreboard(hostView)}
							{@render controls()}
						</div>
					{:else if isDecisiveStage && quiz.decisiveQuestion}
						<div class="flex flex-1 flex-col gap-6">
							<Badge variant="outline" class="w-fit gap-1 px-3 py-1 text-base">
								<Star class="size-4 text-primary" />
								{$t('host.decisive.subtitle')}
							</Badge>
							<div class="flex flex-1 flex-col justify-center gap-8">
								<p class="text-[clamp(1.75rem,4.5vw,4.5rem)] font-extrabold leading-tight">{quiz.decisiveQuestion}</p>
								{#if decisiveRevealed}
									<p class="text-[clamp(2.5rem,7vw,6.5rem)] font-extrabold leading-none text-primary">{quiz.decisiveAnswer}</p>
								{/if}
							</div>
							{@render controls()}
						</div>
					{:else if mode === 'phone' && phase === 'Finished' && hostView}
						<div class="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
							<h1 class="flex items-center justify-center gap-3 text-[clamp(2rem,5vw,4rem)] font-extrabold">
								<Trophy class="size-12 text-primary" />
								{$t('live.host.final')}
							</h1>
							{#if finalPodium.length > 0}
								<Podium
									entries={finalPodium}
									size="tv"
									label={hostView.teamMode ? $t('guestEnd.teamPodiumLabel') : $t('guestEnd.podiumLabel')}
								/>
							{/if}
							{@render bigScoreboard(hostView)}
							{#if (hostView.roundNumber ?? 1) > 1}
								{@render eveningTotals(hostView)}
							{/if}
							{#if hostView.decisiveAnswers.length > 0}
								{@render decisiveAnswerList(hostView)}
							{/if}
							{@render awaySummary(hostView)}
							<div class="flex flex-col items-center gap-3">
								<div class="flex flex-col justify-center gap-3 sm:flex-row">
									<Button size="lg" class="gap-2" onclick={() => (nextRoundOpen = true)}>
										<RotateCcw class="size-5" aria-hidden="true" />
										{$t('guestEnd.host.runAgain')}
									</Button>
									{#if hostShareResult && hostShareResult.total > 0}
										<ShareResultButton
											result={hostShareResult}
											text={$t('guestEnd.share.host', { values: { total: hostShareResult.total } })}
										/>
									{/if}
									<Button size="lg" variant="ghost" href="/host/{quizId}/summary">{$t('live.host.backToSummary')}</Button>
								</div>
								<p class="text-sm text-muted-foreground">{$t('nextRound.hint')}</p>
								<Button variant="link" size="sm" onclick={newPhoneGame}>{$t('nextRound.freshGame')}</Button>
								<CreateOwnCard source="host" class="mt-4 w-full max-w-2xl" />
							</div>
						</div>
					{/if}
				</main>

				{#if mode === 'phone' && hostView && phase !== 'Lobby' && phase !== 'Ready' && phase !== 'Finished'}
					<aside class="space-y-4 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
						{#if revealed && phase === 'Reveal' && !showFinalIntro}
							<Card.Root>
								<Card.Header class="pb-2"><Card.Title class="text-base">{$t('live.host.results')}</Card.Title></Card.Header>
								<Card.Content>
									{#if hostView.results.length === 0}
										<p class="text-sm text-muted-foreground">{$t('live.host.noAnswers')}</p>
									{:else}
										<ul class="space-y-2 text-sm">
											{#each hostView.results as r (r.playerId)}
												<li class="flex items-start justify-between gap-2">
													<span class="min-w-0">
														<span class="font-medium">{r.nickname}</span>
														{#if r.choice !== null && hostView.options}
															<span class="flex items-center gap-1 text-muted-foreground">
																{#if r.answerCorrect}<CheckCircle2 class="size-3.5 shrink-0 text-primary" />{:else}<XCircle class="size-3.5 shrink-0 text-destructive" />{/if}
																<span class="font-semibold {MC_OPTIONS[r.choice]?.text ?? ''}">{MC_OPTIONS[r.choice]?.letter}</span>
																<span class="truncate">{hostView.options[r.choice]}</span>
															</span>
														{:else}
														<span class="flex items-center gap-1 text-muted-foreground">
															{#if r.artistCorrect}<CheckCircle2 class="size-3.5 shrink-0 text-primary" />{:else}<XCircle class="size-3.5 shrink-0 text-destructive" />{/if}
															<span class="truncate">{r.artist || '–'}</span>
														</span>
														<span class="flex items-center gap-1 text-muted-foreground">
															{#if r.answerCorrect}<CheckCircle2 class="size-3.5 shrink-0 text-primary" />{:else}<XCircle class="size-3.5 shrink-0 text-destructive" />{/if}
															<span class="truncate">{r.answer || '–'}</span>
														</span>
														{#if r.year !== null}
															<span class="flex items-center gap-1 text-muted-foreground">
																<CalendarDays class="size-3.5 shrink-0 {r.breakdown.year > 0 ? 'text-primary' : ''}" />
																<span class="tabular-nums">{r.year}</span>
															</span>
														{/if}
														{/if}
														<span class="mt-1 block"><PointsBreakdown breakdown={r.breakdown} size="sm" /></span>
													</span>
													<span class="shrink-0 font-bold tabular-nums">+{r.points}</span>
												</li>
											{/each}
										</ul>
									{/if}
								</Card.Content>
							</Card.Root>
						{/if}
						{#if phase === 'DecisiveReveal'}
							{@render decisiveAnswerList(hostView)}
						{/if}
						{@render sidePanel(hostView)}
					</aside>
				{/if}
			</div>
		</div>
	{/if}
</div>

{#snippet teamSettings()}
	<div class="space-y-3">
		<label class="flex items-start justify-between gap-3">
			<span>
				<span class="flex items-center gap-2 font-medium"><Users class="size-4 text-primary" aria-hidden="true" />{$t('extras.teams.toggle')}</span>
				<span class="block text-sm text-muted-foreground">{$t('extras.teams.description')}</span>
			</span>
			<Switch bind:checked={teamMode} class="mt-1" aria-label={$t('extras.teams.toggle')} />
		</label>
		{#if teamMode}
			<div class="grid gap-2 sm:grid-cols-2">
				{#each teamNames as _, i (i)}
					<div class="flex items-center gap-2">
						<Label for="team-{i}" class="sr-only">{$t('live.host.teamNameLabel', { values: { number: i + 1 } })}</Label>
						<Input id="team-{i}" bind:value={teamNames[i]} maxlength={24} />
						{#if teamNames.length > 2}
							<Button
								variant="ghost"
								size="icon"
								aria-label={$t('live.host.removeTeam', { values: { team: teamNames[i] } })}
								onclick={() => (teamNames = teamNames.filter((_, j) => j !== i))}
							>
								<X class="size-4" />
							</Button>
						{/if}
					</div>
				{/each}
			</div>
			{#if teamNames.length < 8}
				<Button
					variant="outline"
					size="sm"
					onclick={() => (teamNames = [...teamNames, $t('live.host.teamName', { values: { number: teamNames.length + 1 } })])}
				>
					<Plus class="mr-1 size-4" />
					{$t('live.host.addTeam')}
				</Button>
			{/if}
		{/if}
	</div>
{/snippet}

{#snippet playModeSettings()}
	{#if isTrivia}
		<p class="flex items-center justify-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
			<Sparkles class="size-4 shrink-0 text-primary" aria-hidden="true" />{$t('mc.host.triviaMode')}
		</p>
	{:else if isPartyOnly}
		<p class="flex items-center justify-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
			<Music class="size-4 shrink-0 text-primary" aria-hidden="true" />{$t('mc.host.partyOnlyMode')}
		</p>
		{#if partyLoading}
			<p class="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 class="size-4 animate-spin" aria-hidden="true" />{$t('mc.host.preparingParty')}</p>
		{:else if partyError}
			<p class="text-sm text-destructive" role="alert">{partyError}</p>
		{/if}
	{/if}
{/snippet}

{#snippet mcQuestion(options: string[])}
	<div class="space-y-6">
		{#if current}
			{#if currentPrompt}
				<div class="flex flex-col items-center gap-6 md:flex-row">
					{#if current.question.song}
						<HostAudioPlayer bind:this={player} previewUrl={currentPreviewUrl} onPlayingChange={(p) => (audioPlaying = p)} />
					{/if}
					<p class="text-[clamp(2rem,5vw,4.5rem)] font-extrabold leading-tight">
						{currentPrompt === 'Title' ? $t('mc.whichSong') : $t('mc.whichArtist')}
					</p>
				</div>
			{:else}
				<p class="text-[clamp(1.75rem,4.5vw,4rem)] font-extrabold leading-tight">{current.question.question}</p>
			{/if}
		{/if}
		{#if mode === 'phone' && phase === 'Question'}
			<McCountdown
				questionKey={`${currentIndex}`}
				seconds={hostView?.answerWindowSeconds ?? MC_ANSWER_SECONDS}
				openedAt={hostView?.questionOpenedAt}
				frozenSeconds={hostView?.paused ? (hostView.pausedSecondsLeft ?? null) : null}
				size="lg"
			/>
			{#if hostAudio.failed && !tvActive}
				<p class="flex items-center justify-center gap-2 text-lg text-muted-foreground" role="status">
					<VolumeX class="size-5" aria-hidden="true" />{$t('mc.clipFailed')}
				</p>
			{/if}
		{/if}
		<McOptions {options} size="tv" correct={revealed ? correctOption : null} counts={mode === 'phone' && revealed ? (hostView?.optionCounts ?? null) : null} />
		{#if revealed && current?.question.song}
			<p class="text-center text-xl text-muted-foreground">
				<span class="font-semibold text-foreground">{current.question.song.title}</span> · {current.question.song.artist}
			</p>
		{/if}
	</div>
{/snippet}

{#snippet extrasSettings()}
	<fieldset class="space-y-3 rounded-xl border p-4">
		<legend class="flex items-center gap-2 px-1 font-semibold"><Sparkles class="size-4 text-primary" aria-hidden="true" />{$t('extras.title')}</legend>
		<p class="-mt-1 text-sm text-muted-foreground">{$t('extras.description')}</p>
		{#each [
			{ key: 'guessYear', show: !isMultipleChoice, description: mode === 'phone' ? 'extras.guessYear.description' : 'extras.guessYear.singleDescription' },
			{ key: 'speedBonus', show: mode === 'phone', description: isMultipleChoice ? 'mc.speedBonusDescription' : 'extras.speedBonus.description' },
			{ key: 'doubleFinal', show: true, description: hasFinal ? 'extras.doubleFinal.description' : 'extras.doubleFinal.needsRounds' }
		] as option (option.key)}
			{#if option.show}
				<label class="flex items-start justify-between gap-3">
					<span>
						<span class="block font-medium">{$t(`extras.${option.key}.label`)}</span>
						<span class="block text-sm text-muted-foreground">{$t(option.description)}</span>
					</span>
					{#if option.key === 'guessYear'}
						<Switch bind:checked={guessYear} class="mt-1" aria-label={$t('extras.guessYear.label')} />
					{:else if option.key === 'speedBonus'}
						<Switch bind:checked={speedBonus} class="mt-1" aria-label={$t('extras.speedBonus.label')} />
					{:else}
						<Switch bind:checked={doubleFinal} disabled={!hasFinal} class="mt-1" aria-label={$t('extras.doubleFinal.label')} />
					{/if}
				</label>
			{/if}
		{/each}
	</fieldset>
{/snippet}

{#if mode === 'phone' && hostAudio.blocked && phase === 'Question'}
	<!-- The browser refused to start the song without a tap (autoplay policy) -->
	<div class="fixed inset-x-0 bottom-8 z-50 flex justify-center px-4">
		<Button size="lg" class="h-16 px-8 text-xl shadow-2xl" onclick={() => hostAudio.play()}>
			<Volume2 class="mr-2 size-6" aria-hidden="true" />
			{$t('hostStart.tapToPlay')}
		</Button>
	</div>
{/if}

{#snippet readyScreen()}
	{#if readyCount !== null}
		<div class="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="timer" aria-live="assertive">
			<p class="text-[clamp(1.25rem,2.5vw,2rem)] font-semibold text-muted-foreground">{$t('hostStart.countdownLabel')}</p>
			{#key readyCount}
				<p class="ready-count text-[clamp(8rem,22vw,16rem)] font-extrabold leading-none tabular-nums text-primary">{readyCount}</p>
			{/key}
		</div>
	{:else if hostView}
		<div class="flex flex-1 flex-col items-center justify-center gap-6 text-center">
			<Badge variant="outline" class="px-3 py-1 text-base">{$t(modeLabelKey)}</Badge>
			<h1 class="max-w-4xl text-[clamp(2.25rem,6vw,5rem)] font-extrabold leading-tight tracking-tight">{quiz?.title}</h1>
			<p class="flex items-center gap-2 text-[clamp(1.1rem,2vw,1.6rem)] font-semibold">
				<Users class="size-6 text-primary" aria-hidden="true" />
				{$t('hostStart.playersReady', { values: { count: hostView.players.length } })}
			</p>
			<ul class="flex flex-col gap-2 text-[clamp(1rem,1.8vw,1.4rem)] text-muted-foreground sm:flex-row sm:gap-6">
				{#each readyRules as rule, i (rule)}
					<li class="flex items-center justify-center gap-2">
						<span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>{$t(rule)}
					</li>
				{/each}
			</ul>
			{#if tonight}
				<p class="flex w-fit items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-lg font-medium text-primary">
					<Sparkles class="size-5" aria-hidden="true" />{tonight}
				</p>
			{/if}
			{#if quiz?.sections[0]?.title}
				<p class="text-lg text-muted-foreground">{$t('hostStart.firstRound', { values: { title: quiz.sections[0].title } })}</p>
			{/if}
			<div class="flex flex-wrap justify-center gap-3">
				<Button size="lg" variant="outline" class="h-14 px-6 text-lg" onclick={previous}>
					<ChevronLeft class="mr-1 size-5" />
					{$t('hostStart.backToLobby')}
				</Button>
				<Button size="lg" class="h-14 px-10 text-lg" onclick={startCountdown}>
					<Play class="mr-2 size-5" />
					{$t('hostStart.startFirst')}
				</Button>
			</div>
		</div>
	{/if}
{/snippet}

{#snippet finalIntro()}
	<div class="flex flex-1 flex-col items-center justify-center gap-6 text-center">
		<Badge variant="outline" class="px-3 py-1 text-base">{$t('extras.finalIntro.eyebrow')}</Badge>
		<Flame class="final-flame size-20 text-primary" aria-hidden="true" />
		<h1 class="text-[clamp(2.5rem,7vw,6rem)] font-extrabold leading-tight tracking-tight">{$t('extras.finalIntro.title')}</h1>
		<p class="max-w-2xl text-[clamp(1.1rem,2vw,1.75rem)] text-muted-foreground">{$t('extras.finalIntro.body')}</p>
		<div class="flex gap-3">
			<Button size="lg" variant="outline" class="h-14 px-6 text-lg" onclick={previous}>
				<ChevronLeft class="mr-1 size-5" />
				{$t('live.host.previous')}
			</Button>
			<Button size="lg" class="h-14 px-10 text-lg" onclick={next}>
				<Play class="mr-2 size-5" />
				{$t('extras.finalIntro.start')}
			</Button>
		</div>
	</div>
{/snippet}

{#snippet controls()}
	<div class="flex flex-wrap items-center justify-center gap-3">
		<Button size="lg" variant="outline" class="h-14 px-6 text-lg" onclick={previous} disabled={currentIndex <= 0 && !isDecisiveStage}>
			<ChevronLeft class="mr-1 size-5" />
			{$t('live.host.previous')}
		</Button>
		{#if (isQuestionStage && !revealed) || (isDecisiveStage && !decisiveRevealed)}
			<Button size="lg" class="h-14 px-10 text-lg" onclick={reveal}>
				<Eye class="mr-2 size-5" />
				{$t('live.host.reveal')}
			</Button>
		{/if}
		{#if mode === 'phone' && phase === 'Reveal'}
			<Button size="lg" variant="outline" class="h-14 px-6 text-lg" onclick={() => hostInvoke('ShowScoreboard')}>
				<Trophy class="mr-2 size-5" />
				{$t('live.host.showScoreboard')}
			</Button>
		{/if}
		<Button
			size="lg"
			variant={(isQuestionStage && !revealed) || (isDecisiveStage && !decisiveRevealed) ? 'outline' : 'default'}
			class="h-14 px-8 text-lg"
			onclick={next}
		>
			{$t('live.host.next')}
			<ChevronRight class="ml-1 size-5" />
		</Button>
	</div>
{/snippet}

{#snippet bigScoreboard(view: LiveGameHostView)}
	{#if view.teamMode}
		<ol class="grid gap-3 sm:grid-cols-2">
			{#each view.teams as team, i (team.name)}
				<li class="flex items-center justify-between rounded-xl border-2 p-4 text-[clamp(1.25rem,2.5vw,2rem)] font-bold {i === 0 ? 'border-primary bg-primary/10' : ''}">
					<span class="truncate">{i + 1}. {team.name}</span>
					<span class="tabular-nums text-primary">{team.score}</span>
				</li>
			{/each}
		</ol>
	{/if}
	<ol class="space-y-2">
		{#each view.players.slice(0, view.teamMode ? 5 : 10) as p, i (p.id)}
			<li class="flex items-center justify-between gap-4 rounded-lg bg-muted/50 px-4 py-2 text-[clamp(1.1rem,2vw,1.75rem)] {i === 0 ? 'font-extrabold' : 'font-semibold'}">
				<span class="truncate">{i + 1}. {p.nickname}{#if p.team}<span class="text-muted-foreground"> · {p.team}</span>{/if}</span>
				<span class="tabular-nums text-primary">{p.score}</span>
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet decisiveAnswerList(view: LiveGameHostView)}
	<Card.Root>
		<Card.Header class="pb-2"><Card.Title class="text-base">{$t('live.host.decisiveAnswers')}</Card.Title></Card.Header>
		<Card.Content>
			{#if view.decisiveAnswers.length === 0}
				<p class="text-sm text-muted-foreground">{$t('live.host.noDecisiveAnswers')}</p>
			{:else}
				<ul class="space-y-1 text-sm">
					{#each view.decisiveAnswers as a (a.nickname)}
						<li class="flex justify-between gap-2"><span class="font-medium">{a.nickname}</span><span class="truncate">{a.answer}</span></li>
					{/each}
				</ul>
			{/if}
		</Card.Content>
	</Card.Root>
{/snippet}

{#snippet sidePanel(view: LiveGameHostView)}
	{#if view.teamMode}
		<Card.Root>
			<Card.Header class="pb-2"><Card.Title class="text-base">{$t('live.player.teams')}</Card.Title></Card.Header>
			<Card.Content>
				<ul class="space-y-2">
					{#each view.teams as team (team.name)}
						<li class="flex items-center justify-between gap-2">
							<span class="truncate font-medium">{team.name}</span>
							<span class="flex items-center gap-1">
								<Button variant="ghost" size="icon" class="size-8" aria-label={$t('live.host.adjustDown', { values: { name: team.name, points: 5 } })} onclick={() => hostInvoke('AdjustTeamScore', team.name, -5)}>
									<Minus class="size-4" />
								</Button>
								<span class="w-10 text-center font-bold tabular-nums">{team.score}</span>
								<Button variant="ghost" size="icon" class="size-8" aria-label={$t('live.host.adjustUp', { values: { name: team.name, points: 5 } })} onclick={() => hostInvoke('AdjustTeamScore', team.name, 5)}>
									<Plus class="size-4" />
								</Button>
							</span>
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>
	{/if}
	<Card.Root>
		<Card.Header class="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
			<Card.Title class="text-base">{$t('live.host.scoreboard')}</Card.Title>
			{@render showAwaySwitch('side')}
		</Card.Header>
		<Card.Content>
			<ul class="space-y-1.5">
				{#each view.players as p (p.id)}
					<li class="flex items-center justify-between gap-2 text-sm">
						<span class="flex min-w-0 items-center gap-1.5">
							<Tip content={p.connected ? undefined : $t('live.host.disconnected')}>
								<span
									class="size-2 shrink-0 rounded-full {p.connected ? 'bg-primary' : 'bg-muted-foreground/40'}"
								></span>
							</Tip>
							<span class="truncate font-medium {p.connected ? '' : 'text-muted-foreground'}">{p.nickname}</span>
							{#if phase === 'Question' && p.hasAnswered}
								<CheckCircle2 class="size-3.5 shrink-0 text-primary" />
							{/if}
							{#if !p.connected}<span class="sr-only">({$t('live.host.disconnected')})</span>{/if}
							{#if showAway && phase === 'Question' && p.isAwayNow}
								<Tip content={$t('awayTime.awayNow')}>
									<EyeOff class="size-3.5 shrink-0 text-muted-foreground" aria-label={$t('awayTime.awayNow')} />
								</Tip>
							{/if}
							{#if showAway && (phase === 'Reveal' || phase === 'Scoreboard' || phase === 'Standings') && p.awaySecondsThisQuestion > 0}
								<span class="shrink-0 text-xs text-muted-foreground">
									{$t('awayTime.thisQuestion', { values: { time: awayText(p.awaySecondsThisQuestion) ?? '' } })}
								</span>
							{/if}
						</span>
						<span class="flex shrink-0 items-center">
							<Button variant="ghost" size="icon" class="size-7" aria-label={$t('live.host.adjustDown', { values: { name: p.nickname, points: 5 } })} onclick={() => hostInvoke('AdjustPlayerScore', p.id, -5)}>
								<Minus class="size-3.5" />
							</Button>
							<span class="w-9 text-center font-bold tabular-nums">{p.score}</span>
							<Button variant="ghost" size="icon" class="size-7" aria-label={$t('live.host.adjustUp', { values: { name: p.nickname, points: 5 } })} onclick={() => hostInvoke('AdjustPlayerScore', p.id, 5)}>
								<Plus class="size-3.5" />
							</Button>
							<Button variant="ghost" size="icon" class="size-7 text-muted-foreground" aria-label={$t('live.host.kick', { values: { name: p.nickname } })} onclick={() => kick(p.id, p.nickname)}>
								<X class="size-3.5" />
							</Button>
						</span>
					</li>
				{/each}
			</ul>
		</Card.Content>
	</Card.Root>
{/snippet}

{#snippet showAwaySwitch(id: string)}
	<span class="flex shrink-0 items-center gap-2">
		<Label for="show-away-{id}" class="text-xs font-normal text-muted-foreground">{$t('awayTime.show')}</Label>
		<Switch id="show-away-{id}" checked={showAway} onCheckedChange={setShowAway} />
	</span>
{/snippet}

{#snippet eveningTotals(view: LiveGameHostView)}
	<!-- After "Kör igen": points over all rounds of the evening -->
	<Card.Root>
		<Card.Header class="pb-2">
			<Card.Title class="flex items-center gap-2 text-base">
				<Trophy class="size-4 text-primary" aria-hidden="true" />
				{$t('nextRound.eveningTitle', { values: { rounds: view.roundNumber ?? 1 } })}
			</Card.Title>
		</Card.Header>
		<Card.Content>
			<ol class="space-y-1 text-lg">
				{#if view.teamMode}
					{#each [...view.teams].sort((a, b) => (b.eveningScore ?? b.score) - (a.eveningScore ?? a.score)) as team, i (team.name)}
						<li class="flex justify-between gap-2">
							<span class="truncate">{i + 1}. {team.name}</span>
							<span class="font-bold tabular-nums text-primary">{team.eveningScore ?? team.score}</span>
						</li>
					{/each}
				{:else}
					{#each [...view.players].sort((a, b) => (b.eveningScore ?? b.score) - (a.eveningScore ?? a.score)) as p, i (p.id)}
						<li class="flex justify-between gap-2">
							<span class="truncate">{i + 1}. {p.nickname}</span>
							<span class="font-bold tabular-nums text-primary">{p.eveningScore ?? p.score}</span>
						</li>
					{/each}
				{/if}
			</ol>
		</Card.Content>
	</Card.Root>
{/snippet}

{#snippet awaySummary(view: LiveGameHostView)}
	<Card.Root>
		<Card.Header class="flex flex-row items-start justify-between gap-3 space-y-0 pb-2">
			<div class="space-y-1">
				<Card.Title class="flex items-center gap-2 text-base">
					<EyeOff class="size-4 text-muted-foreground" aria-hidden="true" />
					{$t('awayTime.title')}
				</Card.Title>
				{#if showAway}
					<Card.Description>{$t('awayTime.description')}</Card.Description>
				{/if}
			</div>
			{@render showAwaySwitch('summary')}
		</Card.Header>
		{#if showAway}
			<Card.Content>
				{#if view.players.every((p) => p.awaySecondsTotal === 0)}
					<p class="text-sm text-muted-foreground">{$t('awayTime.none')}</p>
				{:else}
					<ul class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
						{#each view.players as p (p.id)}
							<li class="flex justify-between gap-2">
								<span class="truncate font-medium">{p.nickname}</span>
								<span class="shrink-0 tabular-nums {p.awaySecondsTotal > 0 ? '' : 'text-muted-foreground'}">
									{awayText(p.awaySecondsTotal) ?? '–'}
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		{/if}
	</Card.Root>
{/snippet}

<style>
	@media (prefers-reduced-motion: no-preference) {
		:global(.final-flame) {
			animation: final-pulse 1.2s ease-in-out infinite;
		}
	}

	@keyframes final-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.12);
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
