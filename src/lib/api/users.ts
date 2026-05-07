import { api } from './client';
import type { Result, PublicProfile } from '$lib/types/api';

/**
 * Set or clear the current user's public profile username.
 * Pass null to clear (the user's profile page will then 404).
 */
export async function setUsername(username: string | null): Promise<Result<void>> {
	return api.put<void>('/api/users/me/username', { username });
}

/**
 * Public: fetch a user's profile by their chosen username. 404 if not found.
 */
export async function getPublicProfile(username: string): Promise<Result<PublicProfile>> {
	return api.get<PublicProfile>(`/api/users/${encodeURIComponent(username)}/profile`, {
		requiresAuth: false
	});
}
