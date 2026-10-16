import type { PublicationStatus, Quiz, QuizKind } from '$lib/types/api';

/**
 * What the public quiz landing page (/quiz/[id]) needs. Question texts and answers are
 * deliberately left out so they never end up in the server-rendered HTML or search snippets.
 */
export interface QuizOverview {
	id: string;
	title: string;
	description: string;
	publicationStatus: PublicationStatus;
	ownerId: string | null;
	ownerUsername: string | null;
	ownerDisplayName: string | null;
	/** Publicly credited to Quizlas: no owner, or owned by an admin account. */
	isByQuizlas: boolean;
	createdAt: string | null;
	updatedAt: string | null;
	coverImageUrl: string | null;
	coverImageAuthor: string | null;
	coverImageAuthorUrl: string | null;
	originalQuizId: string | null;
	originalQuizTitle: string | null;
	remixCount: number;
	kind: QuizKind;
	sections: { id: string; title: string; questionCount: number }[];
}

export function toQuizOverview(quiz: Quiz): QuizOverview {
	return {
		id: quiz.id,
		title: quiz.title,
		description: quiz.description,
		publicationStatus: quiz.publicationStatus,
		ownerId: quiz.ownerId,
		ownerUsername: quiz.ownerUsername ?? null,
		ownerDisplayName: quiz.ownerDisplayName ?? null,
		isByQuizlas: quiz.isByQuizlas ?? false,
		createdAt: quiz.createdAt ?? null,
		updatedAt: quiz.updatedAt ?? null,
		coverImageUrl: quiz.coverImageUrl ?? null,
		coverImageAuthor: quiz.coverImageAuthor ?? null,
		coverImageAuthorUrl: quiz.coverImageAuthorUrl ?? null,
		originalQuizId: quiz.originalQuizId ?? null,
		originalQuizTitle: quiz.originalQuizTitle ?? null,
		remixCount: quiz.remixCount ?? 0,
		kind: quiz.kind ?? 'Music',
		sections: quiz.sections.map((s) => ({ id: s.id, title: s.title, questionCount: s.questions.length }))
	};
}
