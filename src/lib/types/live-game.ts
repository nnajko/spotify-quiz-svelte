// Types for phone multiplayer (mirrors backend Application/Features/LiveGames/LiveGameViews.cs)

export type LiveGamePhase =
	| 'Lobby'
	| 'Question'
	| 'Reveal'
	| 'Scoreboard'
	| 'Decisive'
	| 'DecisiveReveal'
	| 'Finished'
	/** Short leaderboard between a revealed question and the next one */
	| 'Standings'
	/** "Get ready" screen between the lobby and the first question (then a 3-2-1 countdown) */
	| 'Ready';

export interface LiveGameTeamScore {
	name: string;
	score: number;
	playerCount: number;
	rank: number;
	/** Rank before the last revealed question, or null before any reveal. */
	previousRank: number | null;
	/** Points from the last revealed question. */
	lastQuestionPoints: number;
	/** Points over all rounds of the evening, including this one ("Kör igen" keeps adding). */
	eveningScore?: number;
}

/**
 * How a game is played: Classic (type artist + answer), Party (which song / which artist, four
 * options) or Trivia (multiple-choice questions, no songs).
 */
export type LiveGameMode = 'Classic' | 'Party' | 'Trivia';

/** Party questions: whether the options are song titles or artists. */
export type LiveGamePrompt = 'Title' | 'Artist';

/** Game extras chosen by the host; all on by default. */
export interface LiveGameExtras {
	guessYear: boolean;
	speedBonus: boolean;
	doubleFinal: boolean;
}

/** Points for one answer split by part. `multiplier` is 2 in the double-points final. */
export interface LiveGamePointsBreakdown {
	artist: number;
	answer: number;
	year: number;
	speed: number;
	multiplier: number;
	total: number;
}

export interface LiveGamePlayerSummary {
	id: string;
	nickname: string;
	team: string | null;
	score: number;
	rank: number;
	/** Rank before the last revealed question, or null before any reveal. */
	previousRank: number | null;
	/** Points from the last revealed question. */
	lastQuestionPoints: number;
	connected: boolean;
	/** Points over all rounds of the evening, including this one ("Kör igen" keeps adding). */
	eveningScore?: number;
	hasAnswered: boolean;
	/** Host only: the player's game page is hidden or disconnected right now. */
	isAwayNow: boolean;
	/** Host only: seconds away while questions were open, whole game / current question. */
	awaySecondsTotal: number;
	awaySecondsThisQuestion: number;
}

export interface LiveGameAnswerResult {
	playerId: string;
	nickname: string;
	artist: string;
	answer: string;
	artistCorrect: boolean;
	answerCorrect: boolean;
	year: number | null;
	/** Multiple choice: the option the player picked (0–3). */
	choice: number | null;
	points: number;
	breakdown: LiveGamePointsBreakdown;
}

export interface LiveGameHostView {
	/** The server's clock when the view was built (ISO), to correct for a skewed device clock. */
	serverNow?: string;
	/** When the open multiple-choice question opened (ISO), or null. Countdown and song follow it. */
	questionOpenedAt?: string | null;
	/** How long multiple-choice questions stay open: 30 s for party (the clip), 20 s for trivia. */
	answerWindowSeconds?: number;
	code: string;
	quizId: string;
	quizTitle?: string;
	/** 1 for the first round; each "Kör igen" on the same game adds one. */
	roundNumber?: number;
	phase: LiveGamePhase;
	/** Ready phase: the host started the 3-2-1 countdown; the server opens question 1 when it ends. */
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
	/** First question of the double-points final round, or null. */
	finalRoundStartIndex: number | null;
	isFinalRound: boolean;
	hasYearStep: boolean;
	/** The current song's year once revealed. */
	correctYear: number | null;
	mode: LiveGameMode;
	/** The current question's id (party games skip songs without a clip, so look up by id). */
	currentQuestionId: string | null;
	prompt: LiveGamePrompt | null;
	/** The current multiple-choice question's options (A–D); null for typed questions. */
	options: string[] | null;
	/** Index of the right option, only once revealed. */
	correctOption: number | null;
	/** How many players picked each option, only once revealed. */
	optionCounts: number[] | null;
	/** The current question's clip as the game holds it (refreshed if the stored link expires). */
	previewUrl?: string | null;
	/** The next question's clip, to load in advance. */
	nextPreviewUrl?: string | null;
	teams: LiveGameTeamScore[];
	players: LiveGamePlayerSummary[];
	answeredCount: number;
	results: LiveGameAnswerResult[];
	decisiveAnswers: { nickname: string; answer: string }[];
}

export interface LiveGamePlayerResult {
	correctArtist: string | null;
	correctAnswer: string;
	songTitle: string | null;
	yourArtist: string | null;
	yourAnswer: string | null;
	artistCorrect: boolean;
	answerCorrect: boolean;
	correctYear: number | null;
	yourYear: number | null;
	/** Multiple choice: the right option and the one this player picked. */
	correctOption: number | null;
	yourChoice: number | null;
	points: number;
	breakdown: LiveGamePointsBreakdown;
}

export interface LiveGamePlayerView {
	/** The server's clock when the view was built (ISO), to correct for a skewed device clock. */
	serverNow?: string;
	/** When the open multiple-choice question opened (ISO), or null. Countdown and song follow it. */
	questionOpenedAt?: string | null;
	/** How long multiple-choice questions stay open: 30 s for party (the clip), 20 s for trivia. */
	answerWindowSeconds?: number;
	code: string;
	quizTitle: string;
	/** 1 for the first round; each "Kör igen" on the same game adds one. */
	roundNumber?: number;
	/** Set when the quiz is published, for share links. */
	publicQuizId: string | null;
	playerId: string;
	nickname: string;
	team: string | null;
	phase: LiveGamePhase;
	/** Ready phase: the host started the 3-2-1 countdown. */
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
	sectionTitle: string | null;
	questionText: string | null;
	extras: LiveGameExtras;
	hasYearStep: boolean;
	isFinalRound: boolean;
	hasAnswered: boolean;
	mode: LiveGameMode;
	prompt: LiveGamePrompt | null;
	/** The current multiple-choice question's options; never says which one is right before the reveal. */
	options: string[] | null;
	/** The option this player locked in for the current question. */
	yourChoice: number | null;
	result: LiveGamePlayerResult | null;
	score: number;
	rank: number;
	/** Rank before the last revealed question, or null before any reveal. */
	previousRank: number | null;
	/** Points from the last revealed question. */
	lastQuestionPoints: number;
	/** The closest player above this one (null when leading). */
	ahead: { nickname: string; score: number } | null;
	/** Points over all rounds of the evening, including this one ("Kör igen" keeps adding). */
	eveningScore?: number;
	/** Place by eveningScore (equal scores share a place). */
	eveningRank?: number;
	playerCount: number;
	leaderboard: { nickname: string; team: string | null; score: number; eveningScore?: number }[];
	teams: LiveGameTeamScore[];
	decisiveQuestion: string | null;
	decisiveAnswer: string | null;
}

export interface LiveGameInfo {
	code: string;
	quizTitle: string;
	acceptingPlayers: boolean;
	playerCount: number;
	teams: string[];
	extras: LiveGameExtras;
	mode: LiveGameMode;
}

export interface CreatedLiveGame {
	code: string;
	hostKey: string;
}

export interface LiveGameJoinResult {
	playerId: string;
	playerKey: string;
	view: LiveGamePlayerView;
}
