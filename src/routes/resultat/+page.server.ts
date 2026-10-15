import { apiGet } from '$lib/server/api';
import type { PageServerLoad } from './$types';
import type { Quiz } from '$lib/types/api';
import { parseGameResult } from '$lib/utils/game-result';

const QUIZ_CACHE_MS = 60_000;

export interface ResultQuiz {
	id: string;
	title: string;
	coverImageUrl: string | null;
	songCount: number;
}

/**
 * Shared quiz-night results (/resultat?k=p&p=2&n=9&s=140&q=<quizId>). The link only carries
 * numbers and a quiz id; the quiz title comes from the API and only for published quizzes.
 */
export const load: PageServerLoad = async ({ url, setHeaders }) => {
	const result = parseGameResult(url.searchParams);
	let quiz: ResultQuiz | null = null;

	if (result?.quizId) {
		// API down: the result shows without the quiz card.
		const { data: full } = await apiGet<Quiz>(`/api/quizzes/${result.quizId}/public`, { cacheMs: QUIZ_CACHE_MS });
		if (full?.publicationStatus === 'Approved') {
			quiz = {
				id: full.id,
				title: full.title,
				coverImageUrl: full.coverImageUrl ?? null,
				songCount: full.sections.reduce((sum, section) => sum + section.questions.length, 0)
			};
		}
	}

	setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600' });

	return { result, quiz };
};
