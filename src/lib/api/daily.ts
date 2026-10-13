import { api } from './client';
import { auth } from '$lib/stores/auth.svelte';
import type { Result } from '$lib/types/api';

/** B = artist + title right, A = artist only, T = title only, N = none, _ = not answered yet. */
export type DailyMark = 'B' | 'A' | 'T' | 'N' | '_';

export interface DailyChallengeSong {
	position: number;
	previewUrl: string | null;
}

export interface DailySongReveal {
	position: number;
	mark: DailyMark;
	artistCorrect: boolean;
	titleCorrect: boolean;
	artist: string;
	title: string;
	album: string;
	year: number;
	spotifyTrackId: string;
}

export interface DailyProgress {
	marks: string;
	completed: boolean;
	score: number;
	reveals: DailySongReveal[];
}

export interface DailyChallenge {
	number: number;
	date: string;
	nextChallengeAt: string;
	songs: DailyChallengeSong[];
	progress: DailyProgress;
}

export interface DailyGuessResult {
	reveal: DailySongReveal;
	progress: DailyProgress;
}

export interface DailyStats {
	played: number;
	currentStreak: number;
	maxStreak: number;
	distribution: number[];
	lastPlayedNumber: number | null;
}

export interface AdminDailySong {
	position: number;
	songId: string;
	artist: string;
	title: string;
}

export interface AdminDailyDay {
	date: string;
	number: number;
	exists: boolean;
	isOverridden: boolean;
	playerCount: number;
	canEdit: boolean;
	songs: AdminDailySong[];
}

/** Today's challenge plus the caller's progress. Logged-in players are identified by their token. */
export async function getTodaysDaily(playerKey: string): Promise<Result<DailyChallenge>> {
	await auth.whenReady();
	return api.get<DailyChallenge>(`/api/daily/today?playerKey=${encodeURIComponent(playerKey)}`);
}

/** Answer one song. The first answer for a position is final. */
export async function submitDailyGuess(
	playerKey: string,
	position: number,
	artist: string,
	title: string
): Promise<Result<DailyGuessResult>> {
	await auth.whenReady();
	return api.post<DailyGuessResult>('/api/daily/today/guesses', { playerKey, position, artist, title });
}

/** Server-side stats for logged-in players. */
export async function getDailyStats(): Promise<Result<DailyStats>> {
	await auth.whenReady();
	return api.get<DailyStats>('/api/daily/stats');
}

export async function adminGetDailyChallenges(): Promise<Result<AdminDailyDay[]>> {
	return api.get<AdminDailyDay[]>('/api/admin/daily');
}

export async function adminSetDailyChallenge(date: string, songIds: string[]): Promise<Result<void>> {
	return api.put<void>(`/api/admin/daily/${date}`, { songIds });
}

export async function adminClearDailyChallenge(date: string): Promise<Result<void>> {
	return api.delete<void>(`/api/admin/daily/${date}`);
}
