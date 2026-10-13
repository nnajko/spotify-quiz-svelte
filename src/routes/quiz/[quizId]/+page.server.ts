import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { Quiz } from '$lib/types/api';
import { toQuizOverview, type QuizOverview } from '$lib/utils/quiz-overview';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

export type QuizPageLoadState = 'ok' | 'not-found' | 'unavailable';

export const load: PageServerLoad = async ({ params, url, fetch, setHeaders }) => {
	let quiz: QuizOverview | null = null;
	let state: QuizPageLoadState = 'unavailable';

	try {
		// Anonymous request: only approved quizzes come back. Owners viewing their own draft
		// get "not-found" here and the page retries client-side with their token.
		const response = await fetch(`${API_URL}/api/quizzes/${encodeURIComponent(params.quizId)}/public`);
		if (response.ok) {
			const full: Quiz = await response.json();
			if (full.publicationStatus === 'Approved') {
				quiz = toQuizOverview(full);
				state = 'ok';
			} else {
				state = 'not-found';
			}
		} else if (response.status === 404 || response.status === 400) {
			state = 'not-found';
		}
	} catch {
		state = 'unavailable';
	}

	// Public URLs get a real 404 so search engines drop missing/unpublished quizzes. Owners open
	// their own drafts via ?preview=1 (linked from the editor and "My quizzes"), which keeps the
	// noindex shell and lets the page retry client-side with their token.
	if (state === 'not-found' && url.searchParams.get('preview') !== '1') {
		error(404, 'Quiz not found');
	}

	setHeaders({
		'cache-control':
			state === 'ok' ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' : 'private, no-store'
	});

	return { quiz, state, quizId: params.quizId };
};
