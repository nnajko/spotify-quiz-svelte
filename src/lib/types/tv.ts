// "Visa på TV" (mirrors backend LiveGameTvView.cs and GameHub.Tv.cs)

import type {
	LiveGameExtras,
	LiveGameMode,
	LiveGamePhase,
	LiveGamePointsBreakdown,
	LiveGameTeamScore
} from './live-game';

/** A pairing code shown on the TV, plus the secret the TV keeps to resume after sleeping. */
export interface TvScreenInfo {
	screenId: string;
	code: string;
	expiresAt: string;
	screenKey: string;
}

/** A resumed TV is either paired (view) or shows a fresh code (pairing). */
export interface TvResumeResult {
	view: LiveGameTvView | null;
	pairing: TvScreenInfo | null;
}

/** Whether the host's game has a TV, and whether it is connected right now. */
export interface TvStatus {
	paired: boolean;
	connected: boolean;
}

export interface LiveGameTvPlayer {
	id: string;
	nickname: string;
	team: string | null;
	score: number;
	rank: number;
	previousRank: number | null;
	lastQuestionPoints: number;
	connected: boolean;
	/** Points over all rounds of the evening, including this one ("Kör igen" keeps adding). */
	eveningScore?: number;
	hasAnswered: boolean;
}

export interface LiveGameTvAnswer {
	playerId: string;
	nickname: string;
	artist: string;
	answer: string;
	artistCorrect: boolean;
	answerCorrect: boolean;
	year: number | null;
	choice: number | null;
	points: number;
	breakdown: LiveGamePointsBreakdown;
}

/**
 * What a paired TV shows. Display-only: no host-only data (time away, keys) and no correct
 * answers before the current question is revealed.
 */
export interface LiveGameTvView {
	code: string;
	quizTitle: string;
	/** 1 for the first round; each "Kör igen" on the same game adds one. */
	roundNumber?: number;
	phase: LiveGamePhase;
	countdownStarted: boolean;
	/** The host paused the game ("Pausa"): timers and answers are frozen. */
	paused?: boolean;
	/** When the pause started (ISO), or null. */
	pausedAt?: string | null;
	/** When a requested resume takes effect after a 3-2-1 (ISO), or null. */
	resumeAt?: string | null;
	/** While paused during a multiple-choice question: the frozen seconds left. */
	pausedSecondsLeft?: number | null;
	currentIndex: number;
	totalQuestions: number;
	hasDecisiveQuestion: boolean;
	teamMode: boolean;
	extras: LiveGameExtras;
	mode: LiveGameMode;
	finalRoundStartIndex: number | null;
	isFinalRound: boolean;
	hasYearStep: boolean;
	currentQuestionId: string | null;
	sectionTitle: string | null;
	questionText: string | null;
	prompt: 'Title' | 'Artist' | null;
	options: string[] | null;
	previewUrl: string | null;
	secondsLeft: number | null;
	/** The server's clock when the view was built (ISO), to correct for a skewed device clock. */
	serverNow?: string;
	/** When the open multiple-choice question opened (ISO), or null. Countdown and song follow it. */
	questionOpenedAt?: string | null;
	/** How long multiple-choice questions stay open: 30 s for party (the clip), 20 s for trivia. */
	answerWindowSeconds?: number;
	correctOption: number | null;
	optionCounts: number[] | null;
	correctArtist: string | null;
	correctAnswer: string | null;
	songTitle: string | null;
	correctYear: number | null;
	results: LiveGameTvAnswer[];
	answeredCount: number;
	players: LiveGameTvPlayer[];
	teams: LiveGameTeamScore[];
	decisiveQuestion: string | null;
	decisiveAnswer: string | null;
	decisiveAnswers: { nickname: string; answer: string }[];
}
