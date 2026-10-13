import { api } from './client';
import type { Result } from '$lib/types/api';
import type {
	ModerationOverview,
	ModerationTerm,
	ModerationTermKind,
	ModerationWordListHit,
	QuizModerationReview
} from '$lib/types/moderation';

/** Moderation settings and how the automated decisions compare with admin decisions (admin only). */
export async function getModerationOverview(days = 30): Promise<Result<ModerationOverview>> {
	return api.get<ModerationOverview>(`/api/admin/moderation/overview?days=${days}`);
}

/** The latest automated review for each quiz (admin only, max 100 ids). */
export async function getLatestModerationReviews(quizIds: string[]): Promise<Result<QuizModerationReview[]>> {
	if (quizIds.length === 0) return { success: true, data: [] };
	const ids = quizIds.slice(0, 100).map(encodeURIComponent).join(',');
	return api.get<QuizModerationReview[]>(`/api/admin/moderation/reviews/latest?quizIds=${ids}`);
}

/** Queue a fresh automated review of a pending quiz (admin only). */
export async function requestQuizModeration(quizId: string): Promise<Result<void>> {
	return api.post<void>(`/api/admin/moderation/quizzes/${encodeURIComponent(quizId)}/review`);
}

/** Run text through the word list (no AI) to test terms (admin only). */
export async function checkModerationText(text: string): Promise<Result<ModerationWordListHit[]>> {
	return api.post<ModerationWordListHit[]>('/api/admin/moderation/check-text', { text });
}

export async function getModerationTerms(): Promise<Result<ModerationTerm[]>> {
	return api.get<ModerationTerm[]>('/api/admin/moderation/terms');
}

export async function createModerationTerm(
	term: string,
	kind: ModerationTermKind,
	note?: string
): Promise<Result<ModerationTerm>> {
	return api.post<ModerationTerm>('/api/admin/moderation/terms', { term, kind, note: note || null });
}

export async function deleteModerationTerm(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/admin/moderation/terms/${encodeURIComponent(id)}`);
}
