import { api } from './client';
import type { Result, Song } from '$lib/types/api';

/**
 * Fetch a random song with a usable preview URL. Public endpoint — anonymous-friendly.
 * `excludeIds` lets a session avoid repeats.
 */
export async function getRandomQuickSong(excludeIds: string[] = []): Promise<Result<Song>> {
	const qs = excludeIds.length > 0 ? `?excludeIds=${excludeIds.join(',')}` : '';
	return api.get<Song>(`/api/quick-song/random${qs}`, { requiresAuth: false });
}
