import { api } from './client';
import type { Result, Tag, CreateTagRequest, UpdateTagRequest } from '$lib/types/api';

/**
 * Public: list of currently active tags. Used by the /explore filter and creator tag-pickers.
 */
export async function getTags(): Promise<Result<Tag[]>> {
	return api.get<Tag[]>('/api/tags');
}

/**
 * Admin: list ALL tags including inactive ones.
 */
export async function getAllTagsAdmin(): Promise<Result<Tag[]>> {
	return api.get<Tag[]>('/api/admin/tags');
}

export async function createTag(request: CreateTagRequest): Promise<Result<Tag>> {
	return api.post<Tag>('/api/admin/tags', request);
}

export async function updateTag(id: string, request: UpdateTagRequest): Promise<Result<Tag>> {
	return api.put<Tag>(`/api/admin/tags/${id}`, request);
}

export async function deleteTag(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/admin/tags/${id}`);
}
