import { api } from './client';
import type {
	GenerateTriviaQuizRequest,
	GenerateTriviaQuizResponse,
	Question,
	Result,
	UpdateTriviaQuestionRequest
} from '$lib/types/api';

/** Starts generating a trivia quiz (frågesport) on a topic. Costs one credit like a music quiz. */
export async function generateTriviaQuiz(
	data: GenerateTriviaQuizRequest
): Promise<Result<GenerateTriviaQuizResponse>> {
	return api.post<GenerateTriviaQuizResponse>('/api/quizzes/generate-trivia', data);
}

export async function updateTriviaQuestion(id: string, data: UpdateTriviaQuestionRequest): Promise<Result<Question>> {
	return api.put<Question>(`/api/trivia-questions/${id}`, data);
}

/** Replaces the question with a new AI-written one (counts toward the quiz's regeneration cap). */
export async function regenerateTriviaQuestion(id: string): Promise<Result<Question>> {
	return api.post<Question>(`/api/trivia-questions/${id}/regenerate`, {});
}

export async function deleteTriviaQuestion(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/trivia-questions/${id}`);
}

export async function reorderTriviaQuestions(sectionId: string, questionIds: string[]): Promise<Result<void>> {
	return api.put<void>(`/api/sections/${sectionId}/trivia-order`, { questionIds });
}
