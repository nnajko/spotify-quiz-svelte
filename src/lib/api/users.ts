import { api } from './client';
import type { Result, PublicProfile } from '$lib/types/api';

export interface UsernameResponse {
	username: string | null;
}

/**
 * Set or clear the current user's public profile username.
 * Pass null to clear (the user's profile page will then 404).
 * Returns the canonical (trimmed/lowercased) username, or null if cleared.
 */
export async function setUsername(username: string | null): Promise<Result<UsernameResponse>> {
	return api.put<UsernameResponse>('/api/users/me/username', { username });
}

/**
 * Fetch the current user's claimed username (or null if they haven't set one).
 */
export async function getMyUsername(): Promise<Result<UsernameResponse>> {
	return api.get<UsernameResponse>('/api/users/me/username');
}

/**
 * Public: fetch a user's profile by their chosen username. 404 if not found.
 */
export async function getPublicProfile(username: string): Promise<Result<PublicProfile>> {
	return api.get<PublicProfile>(`/api/users/${encodeURIComponent(username)}/profile`, {
		requiresAuth: false
	});
}

/** Optional service emails the user can turn off under Inställningar. */
export interface EmailPreferences {
	quizReady: boolean;
	/** News and offers from Quizlas (admin mailings). */
	news: boolean;
}

export async function getEmailPreferences(): Promise<Result<EmailPreferences>> {
	return api.get<EmailPreferences>('/api/users/me/email-preferences');
}

export async function updateEmailPreferences(preferences: EmailPreferences): Promise<Result<void>> {
	return api.put<void>('/api/users/me/email-preferences', preferences);
}
