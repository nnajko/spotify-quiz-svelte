import { api } from './client';
import type {
	Question,
	CreateQuestionRequest,
	UpdateQuestionRequest,
	Result
} from '$lib/types/api';

export async function getQuestions(): Promise<Result<Question[]>> {
	return api.get<Question[]>('/api/questions');
}

export async function getQuestion(id: string): Promise<Result<Question>> {
	return api.get<Question>(`/api/questions/${id}`);
}

export async function createQuestion(data: CreateQuestionRequest): Promise<Result<Question>> {
	return api.post<Question>('/api/questions', data);
}

export async function updateQuestion(id: string, data: UpdateQuestionRequest): Promise<Result<Question>> {
	return api.put<Question>(`/api/questions/${id}`, data);
}

export async function deleteQuestion(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/questions/${id}`);
}

/**
 * Ask the AI to regenerate a single question. Free, but rate-limited to a per-quiz cap (10).
 */
export async function regenerateQuestion(id: string): Promise<Result<Question>> {
	return api.post<Question>(`/api/questions/${id}/regenerate`);
}

/**
 * Swap the question's song for another song from the quiz's playlists (preferring songs with a
 * preview) and generate a new question for it. Uses one regeneration.
 */
export async function replaceQuestionSong(quizId: string, questionId: string): Promise<Result<Question>> {
	return api.post<Question>(`/api/quizzes/${quizId}/questions/${questionId}/replace-song`);
}
