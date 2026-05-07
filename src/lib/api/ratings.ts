import { api } from './client';
import type { Result, QuizRating } from '$lib/types/api';

/**
 * Fetch the aggregated rating for a quiz. When called anonymously, `myStars` is null.
 */
export async function getQuizRating(quizId: string): Promise<Result<QuizRating>> {
	return api.get<QuizRating>(`/api/quizzes/${quizId}/rating`, { requiresAuth: false });
}

/**
 * Set the current user's 1–5 star rating on a quiz. Upserts.
 */
export async function rateQuiz(quizId: string, stars: number): Promise<Result<QuizRating>> {
	return api.put<QuizRating>(`/api/quizzes/${quizId}/rating`, { stars });
}

/**
 * Remove the current user's rating on a quiz.
 */
export async function deleteQuizRating(quizId: string): Promise<Result<QuizRating>> {
	return api.delete<QuizRating>(`/api/quizzes/${quizId}/rating`);
}
