import { api } from './client';
import { auth } from '$lib/stores/auth.svelte';
import type { Result } from '$lib/types/api';

export interface QuizScoreResult {
	points: number;
	maxPoints: number;
	correctAnswers: number;
	correctArtists: number;
	/** "Gissa året" points; not part of `points` or the leaderboard. */
	yearPoints: number;
	maxYearPoints: number;
	isPersonalBest: boolean;
	/** True when logged in, so the score is stored on the leaderboard. */
	listed: boolean;
	/** Rank this score has (or would have, when not logged in). */
	rank: number;
}

export interface LeaderboardEntry {
	rank: number;
	displayName: string;
	points: number;
	maxPoints: number;
	achievedAt: string;
	isCurrentUser: boolean;
}

export interface QuizLeaderboard {
	entries: LeaderboardEntry[];
	me: LeaderboardEntry | null;
	totalPlayers: number;
}

export type SubmittedAnswers = Record<string, { answer: string; artist: string; year?: number | null }>;

/** Submit a finished solo play's raw answers; the server scores them. */
export async function submitQuizScore(
	quizId: string,
	answers: SubmittedAnswers
): Promise<Result<QuizScoreResult>> {
	await auth.whenReady();
	return api.post<QuizScoreResult>(`/api/quizzes/${quizId}/scores`, { answers });
}

export async function getQuizLeaderboard(quizId: string): Promise<Result<QuizLeaderboard>> {
	await auth.whenReady();
	return api.get<QuizLeaderboard>(`/api/quizzes/${quizId}/leaderboard`);
}
