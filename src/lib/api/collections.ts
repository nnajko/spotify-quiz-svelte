import { api } from './client';
import type { Result, PublicQuizzesResponse } from '$lib/types/api';

/** A featured themed collection: an active tag with its own page at /explore/{slug}. */
export interface Collection {
	tagId: string;
	slug: string;
	titleSv: string;
	titleEn: string;
	introSv: string;
	introEn: string;
	sortOrder: number;
	/** Number of approved quizzes in the collection. */
	quizCount: number;
}

export interface CollectionPage {
	collection: Collection;
	quizzes: PublicQuizzesResponse;
}

/** Admin view of a tag's collection settings (every tag, featured or not). */
export interface AdminCollection {
	tagId: string;
	slug: string;
	name: string;
	isActive: boolean;
	isCollection: boolean;
	titleSv: string | null;
	titleEn: string | null;
	introSv: string | null;
	introEn: string | null;
	sortOrder: number;
	quizCount: number;
}

export interface UpdateCollectionRequest {
	isCollection: boolean;
	titleSv: string | null;
	titleEn: string | null;
	introSv: string | null;
	introEn: string | null;
	sortOrder: number;
}

export function collectionTitle(collection: Pick<Collection, 'titleSv' | 'titleEn'>, locale: string | null | undefined): string {
	return locale?.startsWith('en') ? collection.titleEn : collection.titleSv;
}

export function collectionIntro(collection: Pick<Collection, 'introSv' | 'introEn'>, locale: string | null | undefined): string {
	return locale?.startsWith('en') ? collection.introEn : collection.introSv;
}

export async function getCollections(): Promise<Result<Collection[]>> {
	return api.get<Collection[]>('/api/collections', { requiresAuth: false });
}

export async function getAdminCollections(): Promise<Result<AdminCollection[]>> {
	return api.get<AdminCollection[]>('/api/admin/collections');
}

export async function updateCollection(
	tagId: string,
	data: UpdateCollectionRequest
): Promise<Result<AdminCollection>> {
	return api.put<AdminCollection>(`/api/admin/collections/${tagId}`, data);
}
