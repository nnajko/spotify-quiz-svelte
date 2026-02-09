import { api } from './client';
import type { UserCreditsResponse, Result } from '$lib/types/api';

export async function getUserCredits(): Promise<Result<UserCreditsResponse>> {
	return api.get<UserCreditsResponse>('/api/credits');
}
