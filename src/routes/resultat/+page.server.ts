import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { Quiz } from '$lib/types/api';
import { parseGameResult } from '$lib/utils/game-result';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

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
export const load: PageServerLoad = async ({ url, fetch, setHeaders }) => {
	const result = parseGameResult(url.searchParams);
	let quiz: ResultQuiz | null = null;

	if (result?.quizId) {
		try {
			const response = await fetch(`${API_URL}/api/quizzes/${result.quizId}/public`);
			if (response.ok) {
				const full: Quiz = await response.json();
				if (full.publicationStatus === 'Approved') {
					quiz = {
						id: full.id,
						title: full.title,
						coverImageUrl: full.coverImageUrl ?? null,
						songCount: full.sections.reduce((sum, section) => sum + section.questions.length, 0)
					};
				}
			}
		} catch {
			// API down: show the result without the quiz card
		}
	}

	setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600' });

	return { result, quiz };
};
