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
	BackfillStatus,
	SongYearRecheckStatus
} from '$lib/types/api';
import type {
	AdminBadges,
	AdminStats,
	AdminUserDetail,
	AdminUserListItem,
	AdminUsersParams,
	PagedResult
} from '$lib/types/admin';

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
 * Re-check song release years with the current rules (only reliable years get "Gissa året").
 */
export async function startSongYearRecheck(): Promise<Result<BackfillStatus>> {
	return api.post<BackfillStatus>('/api/admin/songs/recheck-years');
}

export async function getSongYearRecheckStatus(): Promise<Result<SongYearRecheckStatus>> {
	return api.get<SongYearRecheckStatus>('/api/admin/songs/recheck-years/status');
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
	pageSize: number = 20,
	filters: { status?: 'all' | 'unread' | 'read'; search?: string; kind?: 'all' | 'contact' | 'feedback' } = {}
): Promise<Result<ContactMessagesResponse>> {
	const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
	if (filters.status && filters.status !== 'all') query.set('status', filters.status);
	if (filters.kind && filters.kind !== 'all') query.set('kind', filters.kind);
	if (filters.search) query.set('search', filters.search);
	return api.get<ContactMessagesResponse>(`/api/admin/contact-messages?${query}`);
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
	if (params.sort) searchParams.set('sort', params.sort);
	if (params.dir) searchParams.set('dir', params.dir);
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

/** Sidebar badge counts: pending review, open reports, unread messages and flagged quizzes. */
export async function getAdminBadges(): Promise<Result<AdminBadges>> {
	return api.get<AdminBadges>('/api/admin/badges');
}

/** Dashboard totals, period comparison and daily series for the last `days` days. */
export async function getAdminStats(days = 30): Promise<Result<AdminStats>> {
	return api.get<AdminStats>(`/api/admin/stats?days=${days}`);
}

/** Paged, searchable and sortable user list. */
export async function getAdminUsers(
	params: AdminUsersParams = {}
): Promise<Result<PagedResult<AdminUserListItem>>> {
	const searchParams = new URLSearchParams();
	searchParams.set('page', String(params.page ?? 1));
	searchParams.set('pageSize', String(params.pageSize ?? 20));
	if (params.search) searchParams.set('search', params.search);
	if (params.role) searchParams.set('role', params.role);
	if (params.verified !== undefined && params.verified !== null) {
		searchParams.set('verified', String(params.verified));
	}
	if (params.sort) searchParams.set('sort', params.sort);
	if (params.dir) searchParams.set('dir', params.dir);
	return api.get<PagedResult<AdminUserListItem>>(`/api/admin/users?${searchParams.toString()}`);
}

/** One user with their quizzes and credit transactions. */
export async function getAdminUser(id: string): Promise<Result<AdminUserDetail>> {
	return api.get<AdminUserDetail>(`/api/admin/users/${encodeURIComponent(id)}`);
}
