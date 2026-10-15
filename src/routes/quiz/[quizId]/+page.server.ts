import { error } from '@sveltejs/kit';
import { apiGet } from '$lib/server/api';
import type { PageServerLoad } from './$types';
import type { Quiz } from '$lib/types/api';
import { toQuizOverview, type QuizOverview } from '$lib/utils/quiz-overview';

/** Published quizzes are the same for everyone; the API caches them too, this saves the round trip. */
const QUIZ_CACHE_MS = 60_000;
const QUIZ_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type QuizPageLoadState = 'ok' | 'not-found' | 'unavailable';

export const load: PageServerLoad = async ({ params, url, setHeaders }) => {
	let quiz: QuizOverview | null = null;
	let state: QuizPageLoadState = 'unavailable';

	// Anonymous request: only approved quizzes come back. Owners viewing their own draft
	// get "not-found" here and the page retries client-side with their token. Malformed ids
	// never reach the API (or the cache).
	if (!QUIZ_ID.test(params.quizId)) {
		state = 'not-found';
	} else {
		const response = await apiGet<Quiz>(`/api/quizzes/${params.quizId.toLowerCase()}/public`, {
			// Previews of drafts must always ask the API.
			cacheMs: url.searchParams.get('preview') === '1' ? undefined : QUIZ_CACHE_MS
		});
		if (response.ok && response.data) {
			if (response.data.publicationStatus === 'Approved') {
				quiz = toQuizOverview(response.data);
				state = 'ok';
			} else {
				state = 'not-found';
			}
		} else if (response.status === 404 || response.status === 400) {
			state = 'not-found';
		}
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
