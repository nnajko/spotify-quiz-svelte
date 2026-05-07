import { api } from './client';
import type { Result, QuizFavorite, PublicQuizzesResponse } from '$lib/types/api';

export async function getQuizFavorite(quizId: string): Promise<Result<QuizFavorite>> {
	return api.get<QuizFavorite>(`/api/quizzes/${quizId}/favorite`, { requiresAuth: false });
}

export async function favoriteQuiz(quizId: string): Promise<Result<QuizFavorite>> {
	return api.put<QuizFavorite>(`/api/quizzes/${quizId}/favorite`, {});
}

export async function unfavoriteQuiz(quizId: string): Promise<Result<QuizFavorite>> {
	return api.delete<QuizFavorite>(`/api/quizzes/${quizId}/favorite`);
}

/** Lightweight: just the IDs the current user has favorited. Used to colour /explore card icons. */
export async function getMyFavoriteIds(): Promise<Result<string[]>> {
	return api.get<string[]>('/api/users/me/favorite-ids');
}

/** Paginated list of the current user's favorited quizzes. */
export async function getMyFavorites(params?: {
	page?: number;
	pageSize?: number;
}): Promise<Result<PublicQuizzesResponse>> {
	const search = new URLSearchParams();
	if (params?.page) search.set('page', params.page.toString());
	if (params?.pageSize) search.set('pageSize', params.pageSize.toString());
	const qs = search.toString();
	return api.get<PublicQuizzesResponse>(`/api/users/me/favorites${qs ? `?${qs}` : ''}`);
}
