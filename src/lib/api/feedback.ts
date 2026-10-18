import { api } from './client';
import type { Result } from '$lib/types/api';

export interface FeedbackRequest {
	message?: string;
	/** 1 (🙁) to 4 (😍). */
	rating?: number;
	/** Only used when signed out; signed-in users get their account email. */
	email?: string;
	/** Path only – never the query string. */
	pagePath?: string;
	deviceKind?: 'mobile' | 'desktop';
	/** Honeypot, always empty for people. */
	website?: string;
}

/** "Tyck till": works signed in or out (the session is sent along when there is one). */
export async function sendFeedback(data: FeedbackRequest): Promise<Result<void>> {
	return api.post<void>('/api/feedback', data);
}
