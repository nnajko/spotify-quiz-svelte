import { api } from './client';
import type { Result } from '$lib/types/api';

export interface EmailPreview {
	subject: string;
	html: string;
}

export interface ReengagementCandidate {
	userId: string;
	email: string;
	firstName: string;
	language: string;
	signedUpOnUtc: string;
}

export interface ReengagementPreview {
	/** When the most recent user verified (approximate start of the outage); null if nobody has. */
	defaultSince: string | null;
	since: string;
	count: number;
	excludedWithoutSignupDate: number;
	alreadyContacted: number;
	sample: ReengagementCandidate[];
	previewSv: EmailPreview;
	previewEn: EmailPreview;
	tokenValidityDays: number;
	batchSize: number;
	batchIntervalMinutes: number;
}

export type ReengagementRecipientStatus = 'Queued' | 'Sent' | 'Failed' | 'Skipped';

export interface ReengagementRecipient {
	userId: string;
	email: string;
	status: ReengagementRecipientStatus;
	attempts: number;
	lastError: string | null;
	queuedOnUtc: string;
	sentOnUtc: string | null;
	bonusCreditGranted: boolean;
}

export interface ReengagementStatus {
	queued: number;
	sent: number;
	failed: number;
	skipped: number;
	bonusCreditsGranted: number;
	nextBatchNotBeforeUtc: string | null;
	batchSize: number;
	batchIntervalMinutes: number;
	recipients: ReengagementRecipient[];
}

/** Admin: who would be contacted, plus rendered email previews. Omit `since` for the default. */
export async function getReengagementPreview(since?: string): Promise<Result<ReengagementPreview>> {
	const query = since ? `?since=${encodeURIComponent(since)}` : '';
	return api.get<ReengagementPreview>(`/api/admin/reengagement/preview${query}`);
}

/** Admin: queue every currently matching user. The backend sends in paced batches. */
export async function queueReengagement(since: string): Promise<Result<{ queued: number }>> {
	return api.post<{ queued: number }>('/api/admin/reengagement/queue', { since });
}

export async function getReengagementStatus(): Promise<Result<ReengagementStatus>> {
	return api.get<ReengagementStatus>('/api/admin/reengagement/status');
}

/** Admin: send the email to yourself (no token, no credit) to check deliverability. */
export async function sendReengagementTestEmail(language: 'sv' | 'en'): Promise<Result<{ sentTo: string }>> {
	return api.post<{ sentTo: string }>('/api/admin/reengagement/test-email', { language });
}
