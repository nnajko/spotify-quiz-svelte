import { api } from './client';
import type { Section, CreateSectionRequest, UpdateSectionRequest, Result } from '$lib/types/api';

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
