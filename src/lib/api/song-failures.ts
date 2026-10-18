import { api } from './client';
import type { Result } from '$lib/types/api';
import type {
	SongPlaybackAction,
	SongPlaybackActionResult,
	SongPlaybackFailuresPage,
	SongQuiz
} from '$lib/types/admin';

export async function getSongPlaybackFailures(
	days: 7 | 30,
	page = 1,
	pageSize = 25
): Promise<Result<SongPlaybackFailuresPage>> {
	const query = new URLSearchParams({ days: String(days), page: String(page), pageSize: String(pageSize) });
	return api.get<SongPlaybackFailuresPage>(`/api/admin/song-failures?${query}`);
}

export async function getSongQuizzes(songId: string): Promise<Result<SongQuiz[]>> {
	return api.get<SongQuiz[]>(`/api/admin/song-failures/${songId}/quizzes`);
}

export async function runSongPlaybackAction(
	songId: string,
	action: SongPlaybackAction
): Promise<Result<SongPlaybackActionResult>> {
	return api.post<SongPlaybackActionResult>(`/api/admin/song-failures/${songId}/${action}`, {});
}
