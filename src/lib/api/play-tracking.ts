import { api } from './client';
import type { Result } from '$lib/types/api';

export interface QuizPlaySession {
	sessionId: string;
}

export interface QuizAnalyticsDailyPoint {
	date: string; // YYYY-MM-DD
	plays: number;
}

export interface QuizAnalytics {
	quizId: string;
	totalPlays: number;
	completedPlays: number;
	completionRate: number | null;
	playsLast30Days: number;
	daily: QuizAnalyticsDailyPoint[];
	soloPlays: number;
	hostedPlays: number;
}

/** Anonymous-allowed. Records the start of a play; returns the sessionId to pass to complete(). */
export async function startQuizPlay(
	quizId: string,
	mode: 'solo' | 'hosted'
): Promise<Result<QuizPlaySession>> {
	return api.post<QuizPlaySession>(`/api/quizzes/${quizId}/plays/start`, { mode }, { requiresAuth: false });
}

/** Anonymous-allowed. Idempotent — second call is a no-op. */
export async function completeQuizPlay(sessionId: string): Promise<Result<void>> {
	return api.post<void>(`/api/quizzes/plays/${sessionId}/complete`, {}, { requiresAuth: false });
}

/** Owner / admin only. */
export async function getQuizAnalytics(quizId: string): Promise<Result<QuizAnalytics>> {
	return api.get<QuizAnalytics>(`/api/quizzes/${quizId}/analytics`);
}
