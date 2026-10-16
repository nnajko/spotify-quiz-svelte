import { api } from './client';
import { auth } from '$lib/stores/auth.svelte';
import type { CreatedParty, PartyRound, Result } from '$lib/types/api';

/** Starts a party straight from a public playlist: no AI, free, needs an account. */
export async function createParty(playlistUrl: string): Promise<Result<CreatedParty>> {
	return api.post<CreatedParty>('/api/party', { playlistUrl });
}

/** A music quiz as a solo party round. Works anonymously for published quizzes. */
export async function getPartyRound(quizId: string): Promise<Result<PartyRound>> {
	await auth.whenReady();
	return api.get<PartyRound>(`/api/quizzes/${quizId}/party`);
}
