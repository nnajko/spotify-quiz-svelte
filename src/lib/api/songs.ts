import { api } from './client';
import type { Song, UpdateSongRequest, Result } from '$lib/types/api';

export async function getSongs(): Promise<Result<Song[]>> {
	return api.get<Song[]>('/api/songs');
}

export async function getSong(id: string): Promise<Result<Song>> {
	return api.get<Song>(`/api/songs/${id}`);
}

export async function addSong(spotifyId: string): Promise<Result<Song>> {
	return api.post<Song>(`/api/songs?identifier=${encodeURIComponent(spotifyId)}`);
}

export async function updateSong(id: string, data: UpdateSongRequest): Promise<Result<Song>> {
	return api.put<Song>(`/api/songs/${id}`, data);
}

export async function deleteSong(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/songs/${id}`);
}
