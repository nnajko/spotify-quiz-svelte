import { api } from './client';
import type { Result, PlaylistPreview } from '$lib/types/api';

/**
 * Fetch a lightweight preview of the playlist (track count + first few songs)
 * so the user can confirm before charging a credit.
 */
export async function getPlaylistPreview(url: string): Promise<Result<PlaylistPreview>> {
	const qs = new URLSearchParams({ url }).toString();
	return api.get<PlaylistPreview>(`/api/playlists/preview?${qs}`);
}
