import { api } from './client';
import type { Result } from '$lib/types/api';
import type {
	AdminGenerateQuizRequest,
	AdminGenerateQuizResponse,
	AdminSeason,
	AdminSeasonQuiz,
	QuizPromptPreview
} from '$lib/types/seasons';

export async function getAdminSeasons(): Promise<Result<AdminSeason[]>> {
	return api.get<AdminSeason[]>('/api/admin/seasons');
}

export async function getAdminSeasonQuizzes(slug: string): Promise<Result<AdminSeasonQuiz[]>> {
	return api.get<AdminSeasonQuiz[]>(`/api/admin/seasons/${encodeURIComponent(slug)}/quizzes`);
}

export async function setAdminSeasonQuizzes(slug: string, quizIds: string[]): Promise<Result<AdminSeasonQuiz[]>> {
	return api.put<AdminSeasonQuiz[]>(`/api/admin/seasons/${encodeURIComponent(slug)}/quizzes`, { quizIds });
}

/** Backoffice generation: no credits, a Quizlas-owned quiz, optional guidance, season and publish. */
export async function adminGenerateQuiz(data: AdminGenerateQuizRequest): Promise<Result<AdminGenerateQuizResponse>> {
	return api.post<AdminGenerateQuizResponse>('/api/admin/quizzes/generate', data);
}

/** The assembled prompt for a style, theme and guidance, without calling the AI. */
export async function previewQuizPrompt(data: {
	style?: string;
	theme?: string;
	promptGuidance?: string;
}): Promise<Result<QuizPromptPreview>> {
	return api.post<QuizPromptPreview>('/api/admin/quizzes/generate/prompt-preview', data);
}
