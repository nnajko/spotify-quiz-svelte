// Types for phone multiplayer (mirrors backend Application/Features/LiveGames/LiveGameViews.cs)

export type LiveGamePhase =
	| 'Lobby'
	| 'Question'
	| 'Reveal'
	| 'Scoreboard'
	| 'Decisive'
	| 'DecisiveReveal'
	| 'Finished';

export interface LiveGameTeamScore {
	name: string;
	score: number;
	playerCount: number;
}

export interface LiveGamePlayerSummary {
	id: string;
	nickname: string;
	team: string | null;
	score: number;
	connected: boolean;
	hasAnswered: boolean;
}

export interface LiveGameAnswerResult {
	playerId: string;
	nickname: string;
	artist: string;
	answer: string;
	artistCorrect: boolean;
	answerCorrect: boolean;
	points: number;
}

export interface LiveGameHostView {
	code: string;
	quizId: string;
	phase: LiveGamePhase;
	currentIndex: number;
	totalQuestions: number;
	hasDecisiveQuestion: boolean;
	teamMode: boolean;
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
	points: number;
}

export interface LiveGamePlayerView {
	code: string;
	quizTitle: string;
	playerId: string;
	nickname: string;
	team: string | null;
	phase: LiveGamePhase;
	currentIndex: number;
	totalQuestions: number;
	sectionTitle: string | null;
	questionText: string | null;
	hasAnswered: boolean;
	result: LiveGamePlayerResult | null;
	score: number;
	rank: number;
	playerCount: number;
	leaderboard: { nickname: string; team: string | null; score: number }[];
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
