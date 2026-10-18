import { api } from './client';
import type { Result } from '$lib/types/api';

export type MailingAudience = 'AllVerified' | 'Paying' | 'TestOnly';
export type MailingStatus = 'Draft' | 'Sending' | 'Paused' | 'Completed' | 'Cancelled';

export interface MailingCounts {
	total: number;
	pending: number;
	sent: number;
	failed: number;
	skipped: number;
	bonusGranted: number;
}

export interface MailingSummary {
	id: string;
	name: string;
	subject: string;
	status: MailingStatus;
	audience: MailingAudience;
	grantBonusCredit: boolean;
	createdOnUtc: string;
	updatedOnUtc: string;
	startedOnUtc: string | null;
	completedOnUtc: string | null;
	cancelledOnUtc: string | null;
	counts: MailingCounts;
}

export interface MailingFailure {
	recipientId: string;
	email: string;
	error: string | null;
	attempts: number;
}

export interface MailingDetail {
	summary: MailingSummary;
	preheader: string;
	body: string;
	startedByEmail: string | null;
	failures: MailingFailure[];
	perMinute: number;
	dailyLimit: number;
	sentLast24Hours: number;
}

export interface MailingDraft {
	name: string;
	subject: string;
	preheader: string;
	body: string;
	audience: MailingAudience;
	grantBonusCredit: boolean;
}

export interface MailingPreview {
	subject: string;
	html: string;
}

export interface MailingAudienceCount {
	count: number;
	perMinute: number;
	dailyLimit: number;
	sentLast24Hours: number;
}

export interface NewsSubscription {
	subscribed: boolean;
	maskedEmail: string;
}

const base = '/api/admin/mailings';

export const getMailings = (): Promise<Result<MailingSummary[]>> => api.get(base);

export const getMailing = (id: string): Promise<Result<MailingDetail>> => api.get(`${base}/${id}`);

export const createMailing = (draft: MailingDraft): Promise<Result<{ id: string }>> => api.post(base, draft);

export const updateMailing = (id: string, draft: MailingDraft): Promise<Result<{ id: string }>> =>
	api.put(`${base}/${id}`, draft);

export const deleteMailing = (id: string): Promise<Result<void>> => api.delete(`${base}/${id}`);

export const previewMailing = (content: Pick<MailingDraft, 'subject' | 'preheader' | 'body'>): Promise<Result<MailingPreview>> =>
	api.post(`${base}/preview`, content);

export const countMailingAudience = (audience: MailingAudience): Promise<Result<MailingAudienceCount>> =>
	api.get(`${base}/audience-count?audience=${audience}`);

export const sendMailingTest = (id: string): Promise<Result<void>> => api.post(`${base}/${id}/test`);

export const startMailing = (id: string): Promise<Result<{ recipients: number }>> => api.post(`${base}/${id}/start`);

export const changeMailingState = (id: string, action: 'pause' | 'resume' | 'cancel'): Promise<Result<void>> =>
	api.post(`${base}/${id}/${action}`);

export const retryMailingFailures = (id: string): Promise<Result<{ retried: number }>> =>
	api.post(`${base}/${id}/retry-failed`);

// Public: the unsubscribe link in every mailing (no sign-in, the token identifies the user)

export const getNewsSubscription = (token: string): Promise<Result<NewsSubscription>> =>
	api.get(`/api/mailings/unsubscribe?token=${encodeURIComponent(token)}`);

export const unsubscribeNews = (token: string): Promise<Result<NewsSubscription>> =>
	api.post(`/api/mailings/unsubscribe?token=${encodeURIComponent(token)}`);

export const resubscribeNews = (token: string): Promise<Result<NewsSubscription>> =>
	api.post(`/api/mailings/resubscribe?token=${encodeURIComponent(token)}`);
