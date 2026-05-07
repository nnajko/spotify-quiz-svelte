import { api } from './client';
import type { Section, CreateSectionRequest, UpdateSectionRequest, Question, Result } from '$lib/types/api';

export async function getSection(id: string): Promise<Result<Section>> {
	return api.get<Section>(`/api/sections/${id}`);
}

export async function getSections(): Promise<Result<Section[]>> {
	return api.get<Section[]>('/api/sections');
}

export async function createSection(data: CreateSectionRequest): Promise<Result<Section>> {
	return api.post<Section>('/api/sections', data);
}

export async function updateSection(
	id: string,
	data: UpdateSectionRequest
): Promise<Result<Section>> {
	return api.put<Section>(`/api/sections/${id}`, data);
}

export async function deleteSection(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/sections/${id}`);
}

/**
 * Add a new section to a quiz (owner-aware). Sets Order = (max + 1) within the quiz.
 */
export async function addSectionToQuiz(
	quizId: string,
	data: { title: string; description: string }
): Promise<Result<Section>> {
	return api.post<Section>(`/api/quizzes/${quizId}/sections`, data);
}

/**
 * Replace the section ordering for a quiz. Pass the section IDs in the desired order.
 */
export async function reorderSections(quizId: string, orderedSectionIds: string[]): Promise<Result<void>> {
	return api.put<void>(`/api/quizzes/${quizId}/sections/order`, { orderedSectionIds });
}

/**
 * Add a new question to a section by Spotify track ID. Backend resolves the song,
 * asks the AI for a question that fits the section, and inserts it at the end.
 */
export async function addSpotifyTrackQuestion(
	sectionId: string,
	spotifyTrackId: string
): Promise<Result<Question>> {
	return api.post<Question>(`/api/sections/${sectionId}/questions/spotify`, { spotifyTrackId });
}

/**
 * Replace the question ordering within a section.
 */
export async function reorderQuestions(sectionId: string, orderedQuestionIds: string[]): Promise<Result<void>> {
	return api.put<void>(`/api/sections/${sectionId}/questions/order`, { orderedQuestionIds });
}
