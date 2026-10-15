import { api } from './client';
import type { Result } from '$lib/types/api';

export type QuizReportReason = 'FactuallyWrong' | 'WrongAnswer' | 'Inappropriate' | 'Other';
export type QuizReportStatus = 'Open' | 'Resolved' | 'Dismissed';

export const QUIZ_REPORT_REASONS: QuizReportReason[] = ['FactuallyWrong', 'WrongAnswer', 'Inappropriate', 'Other'];
export const MAX_REPORT_COMMENT_LENGTH = 500;

export interface CreateQuizReportRequest {
	questionId?: string | null;
	reason: QuizReportReason;
	comment?: string | null;
}

export interface ReportComment {
	reason: QuizReportReason;
	comment: string;
	createdAt: string;
}

export interface QuestionReportGroup {
	/** null = the report is about the whole quiz */
	questionId: string | null;
	count: number;
	reasons: Partial<Record<QuizReportReason, number>>;
	comments: ReportComment[];
}

export interface QuizReportSummary {
	quizId: string;
	openCount: number;
	groups: QuestionReportGroup[];
}

export interface AdminQuizReport {
	id: string;
	quizId: string;
	quizTitle: string;
	quizPublicationStatus: string;
	questionId: string | null;
	questionText: string | null;
	questionAnswer: string | null;
	songTitle: string | null;
	songArtist: string | null;
	reason: QuizReportReason;
	comment: string | null;
	status: QuizReportStatus;
	reportedByLoggedInUser: boolean;
	createdAt: string;
	resolvedAt: string | null;
}

export interface AdminQuizReportsResponse {
	items: AdminQuizReport[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

/** Report a quiz (no questionId) or one of its questions. Works logged in or anonymously. */
export function reportQuiz(quizId: string, request: CreateQuizReportRequest): Promise<Result<void>> {
	return api.post<void>(`/api/quizzes/${quizId}/reports`, request);
}

/** Open reports on the caller's own quiz (owner or admin). */
export function getQuizReports(quizId: string): Promise<Result<QuizReportSummary>> {
	return api.get<QuizReportSummary>(`/api/quizzes/${quizId}/reports`);
}

/** Mark all open reports on a question (or the quiz itself when questionId is null) as fixed. */
export function resolveQuizReports(quizId: string, questionId: string | null): Promise<Result<{ resolved: number }>> {
	return api.post<{ resolved: number }>(`/api/quizzes/${quizId}/reports/resolve`, { questionId });
}

export function getAdminQuizReports(params: {
	status?: QuizReportStatus | '';
	reason?: QuizReportReason | '';
	/** Matches quiz title or comment */
	search?: string;
	page?: number;
	pageSize?: number;
}): Promise<Result<AdminQuizReportsResponse>> {
	const query = new URLSearchParams();
	if (params.status) query.set('status', params.status);
	if (params.reason) query.set('reason', params.reason);
	if (params.search) query.set('search', params.search);
	query.set('page', String(params.page ?? 1));
	query.set('pageSize', String(params.pageSize ?? 20));
	return api.get<AdminQuizReportsResponse>(`/api/admin/reports?${query}`);
}

export function getOpenQuizReportCount(): Promise<Result<{ count: number }>> {
	return api.get<{ count: number }>('/api/admin/reports/open-count');
}

export function closeQuizReport(id: string, action: 'resolve' | 'dismiss'): Promise<Result<void>> {
	return api.post<void>(`/api/admin/reports/${id}/${action}`);
}
