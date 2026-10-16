import { api } from './client';
import { auth } from '$lib/stores/auth.svelte';
import type { CreatedParty, CreatePartyRequest, PartyDecades, PartyRound, Result } from '$lib/types/api';

/**
 * Starts a party – random songs from the whole library (optionally one decade), or a public
 * playlist. No AI, free, needs an account.
 */
export async function createParty(request: CreatePartyRequest): Promise<Result<CreatedParty>> {
	return api.post<CreatedParty>('/api/party', request);
}

/** The decades a library party can be narrowed to (counts only, no account needed). */
export async function getPartyDecades(): Promise<Result<PartyDecades>> {
	return api.get<PartyDecades>('/api/party/decades');
}

/** A party as a solo round, for replaying it on your own (owner and admins). */
export async function getPartyRound(quizId: string): Promise<Result<PartyRound>> {
	await auth.whenReady();
	return api.get<PartyRound>(`/api/quizzes/${quizId}/party`);
}
