import { api } from './client';
import { auth } from '$lib/stores/auth.svelte';
import type {
	Quiz,
	UpdateQuizRequest,
	GenerateQuizRequest,
	GenerateQuizResponse,
	PendingQuiz,
	PublicQuizzesResponse,
	GetPublicQuizzesParams,
	QuizVisibility,
	UpdateQuizVisibilityRequest,
	QuizSubmission,
	RemixQuizResponse,
	QuizKind,
	PublicQuizSummary,
	Result
} from '$lib/types/api';

export async function getQuizzes(): Promise<Result<Quiz[]>> {
	return api.get<Quiz[]>('/api/quizzes');
}

export async function getPendingQuizzes(): Promise<Result<PendingQuiz[]>> {
	return api.get<PendingQuiz[]>('/api/quizzes/pending');
}

export async function getQuiz(id: string): Promise<Result<Quiz>> {
	return api.get<Quiz>(`/api/quizzes/${id}`);
}

// Public endpoint - works anonymously for approved quizzes. Sends the token when logged in so
// owners (and admins) can also open their unapproved quizzes.
export async function getPublicQuiz(id: string): Promise<Result<Quiz>> {
	await auth.whenReady();
	return api.get<Quiz>(`/api/quizzes/${id}/public`);
}

// Get paginated list of public quizzes - doesn't require auth
export async function getPublicQuizzes(
	params?: GetPublicQuizzesParams
): Promise<Result<PublicQuizzesResponse>> {
	const searchParams = new URLSearchParams();
	if (params?.page) searchParams.set('page', params.page.toString());
	if (params?.pageSize) searchParams.set('pageSize', params.pageSize.toString());
	if (params?.search) searchParams.set('search', params.search);
	if (params?.sort && params.sort !== 'latest') {
		searchParams.set('sort', params.sort);
	}
	if (params?.kind) searchParams.set('kind', params.kind);

	const queryString = searchParams.toString();
	const url = `/api/quizzes/public${queryString ? `?${queryString}` : ''}`;

	return api.get<PublicQuizzesResponse>(url, { requiresAuth: false });
}

/**
 * "Nästa quiz" after a solo round: up to three published quizzes like the one just played.
 * Sends the session when there is one, so quizzes the player has already played are skipped.
 */
export async function getNextQuizzes(quizId: string, kind?: QuizKind): Promise<Result<{ items: PublicQuizSummary[] }>> {
	const query = kind ? `?kind=${kind}` : '';
	return api.get<{ items: PublicQuizSummary[] }>(`/api/quizzes/${encodeURIComponent(quizId)}/next${query}`);
}

/** "Slumpa ett quiz": one random published quiz of the given kind. Doesn't require auth. */
export async function getRandomPublicQuiz(kind: QuizKind): Promise<Result<{ quizId: string }>> {
	return api.get<{ quizId: string }>(`/api/quizzes/public/random?kind=${kind}`, { requiresAuth: false });
}

// Update quiz visibility (public/private) - Admin only
export async function updateQuizVisibility(
	id: string,
	data: UpdateQuizVisibilityRequest
): Promise<Result<QuizVisibility>> {
	return api.put<QuizVisibility>(`/api/quizzes/${id}/visibility`, data);
}

// Submit quiz for admin approval
export async function submitQuizForApproval(id: string): Promise<Result<QuizSubmission>> {
	return api.post<QuizSubmission>(`/api/quizzes/${id}/submit`, {});
}

// Withdraw pending quiz submission
export async function withdrawQuizSubmission(id: string): Promise<Result<QuizSubmission>> {
	return api.post<QuizSubmission>(`/api/quizzes/${id}/withdraw`, {});
}

export async function generateQuiz(data: GenerateQuizRequest): Promise<Result<GenerateQuizResponse>> {
	return api.post<GenerateQuizResponse>('/api/quizzes/generate', data);
}

export async function updateQuiz(id: string, data: UpdateQuizRequest): Promise<Result<Quiz>> {
	return api.put<Quiz>(`/api/quizzes/${id}`, data);
}

export async function deleteQuiz(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/quizzes/${id}`);
}

/** Copies an approved quiz into a new private draft owned by the current user. */
export async function remixQuiz(id: string): Promise<Result<RemixQuizResponse>> {
	return api.post<RemixQuizResponse>(`/api/quizzes/${id}/remix`);
}
