import { api } from './client';
import type {
	Result,
	AdminGrantCreditResponse,
	AdminAdjustCreditsResponse,
	AdminAdjustCreditsRequest,
	AdminChangeUserRoleResponse,
	CreditAdjustmentMode,
	UserCreditsResponse,
	PendingQuiz,
	User,
	UserRole,
	ContactMessagesResponse,
	UnreadContactMessagesCountResponse,
	PendingApprovalQuizzesResponse,
	AllQuizzesResponse,
	GetAllQuizzesParams,
	PublicationStatus,
	RegisterRequest,
	UpdateUserRequest,
	QuizApproval,
	QuizRejection,
	RejectQuizRequest,
	CoverImageDto,
	BackfillStatus
} from '$lib/types/api';

/**
 * Grant a credit to a user (admin only)
 */
export async function grantCredit(userId: string): Promise<Result<AdminGrantCreditResponse>> {
	return api.post<AdminGrantCreditResponse>('/api/admin/credits/grant', { userId });
}

/**
 * Start the song-preview backfill background job (admin only).
 * If a job is already running, this call returns the current status without starting another.
 */
export async function startBackfillSongPreviews(): Promise<Result<BackfillStatus>> {
	return api.post<BackfillStatus>('/api/admin/songs/backfill-previews');
}

/**
 * Poll the running backfill job's progress.
 */
export async function getBackfillSongPreviewsStatus(): Promise<Result<BackfillStatus>> {
	return api.get<BackfillStatus>('/api/admin/songs/backfill-previews/status');
}

/**
 * Adjust a user's credits (admin only)
 * @param userId - The user to adjust credits for
 * @param amount - The amount (absolute value for Set mode, delta for Adjust mode)
 * @param mode - 'Set' for absolute value, 'Adjust' for delta
 */
export async function adjustCredits(
	userId: string,
	amount: number,
	mode: CreditAdjustmentMode
): Promise<Result<AdminAdjustCreditsResponse>> {
	const request: AdminAdjustCreditsRequest = { userId, amount, mode };
	return api.post<AdminAdjustCreditsResponse>('/api/admin/credits/adjust', request);
}

/**
 * Delete a user (admin only)
 */
export async function deleteUser(userId: string): Promise<Result<void>> {
	return api.delete<void>(`/api/users/${userId}`);
}

/**
 * Change a user's role (admin only)
 */
export async function changeUserRole(
	userId: string,
	role: UserRole
): Promise<Result<AdminChangeUserRoleResponse>> {
	return api.post<AdminChangeUserRoleResponse>(`/api/admin/users/${userId}/role`, { role });
}

/**
 * Get any user's credits (admin only)
 */
export async function getUserCredits(userId: string): Promise<Result<UserCreditsResponse>> {
	return api.get<UserCreditsResponse>(`/api/admin/users/${userId}/credits`);
}

/**
 * Get all pending quiz generation jobs (admin only)
 */
export async function getAllPendingQuizzes(): Promise<Result<PendingQuiz[]>> {
	return api.get<PendingQuiz[]>('/api/admin/quizzes/pending');
}

/**
 * Get all users (admin only) - uses regular users endpoint but can see all
 * Note: You may need to add this endpoint on the backend
 */
export async function getUsers(): Promise<Result<User[]>> {
	return api.get<User[]>('/api/users');
}

/**
 * Get contact messages with pagination (admin only)
 */
export async function getContactMessages(
	page: number = 1,
	pageSize: number = 20
): Promise<Result<ContactMessagesResponse>> {
	return api.get<ContactMessagesResponse>(
		`/api/admin/contact-messages?page=${page}&pageSize=${pageSize}`
	);
}

/**
 * Get unread contact messages count (admin only)
 */
export async function getUnreadContactMessagesCount(): Promise<
	Result<UnreadContactMessagesCountResponse>
> {
	return api.get<UnreadContactMessagesCountResponse>('/api/admin/contact-messages/unread-count');
}

/**
 * Mark a contact message as read (admin only)
 */
export async function markContactMessageRead(id: string): Promise<Result<void>> {
	return api.post<void>(`/api/admin/contact-messages/${id}/read`, {});
}

/**
 * Delete a contact message (admin only)
 */
export async function deleteContactMessage(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/admin/contact-messages/${id}`);
}

/**
 * Get quizzes pending approval (admin only)
 */
export async function getPendingApprovalQuizzes(
	page: number = 1,
	pageSize: number = 20
): Promise<Result<PendingApprovalQuizzesResponse>> {
	return api.get<PendingApprovalQuizzesResponse>(
		`/api/admin/quizzes/pending-approval?page=${page}&pageSize=${pageSize}`
	);
}

/**
 * Approve a pending quiz (admin only)
 */
export async function approveQuiz(id: string): Promise<Result<QuizApproval>> {
	return api.post<QuizApproval>(`/api/admin/quizzes/${id}/approve`, {});
}

/**
 * Reject a pending quiz (admin only)
 */
export async function rejectQuiz(id: string, reason: string): Promise<Result<QuizRejection>> {
	const request: RejectQuizRequest = { reason };
	return api.post<QuizRejection>(`/api/admin/quizzes/${id}/reject`, request);
}

/**
 * Unpublish an approved quiz (admin only)
 */
export async function unpublishQuiz(id: string): Promise<Result<QuizApproval>> {
	return api.post<QuizApproval>(`/api/admin/quizzes/${id}/unpublish`, {});
}

/**
 * Regenerate the Unsplash cover image for a quiz (admin only)
 */
export async function regenerateCoverImage(quizId: string): Promise<Result<CoverImageDto>> {
	return api.post<CoverImageDto>(`/api/admin/quizzes/${quizId}/regenerate-cover-image`, {});
}

/**
 * Get all quizzes with pagination, search, and status filter (admin only)
 */
export async function getAllQuizzes(
	params: GetAllQuizzesParams = {}
): Promise<Result<AllQuizzesResponse>> {
	const searchParams = new URLSearchParams();
	searchParams.set('page', String(params.page ?? 1));
	searchParams.set('pageSize', String(params.pageSize ?? 20));
	if (params.search) searchParams.set('search', params.search);
	if (params.status) searchParams.set('status', params.status);
	return api.get<AllQuizzesResponse>(`/api/admin/quizzes?${searchParams.toString()}`);
}

/**
 * Create a new user (admin only)
 */
export async function createUser(data: RegisterRequest): Promise<Result<User>> {
	return api.post<User>('/api/users', data);
}

/**
 * Update a user's profile (admin only)
 */
export async function updateUser(
	userId: string,
	data: UpdateUserRequest
): Promise<Result<User>> {
	return api.put<User>(`/api/users/${userId}`, data);
}
