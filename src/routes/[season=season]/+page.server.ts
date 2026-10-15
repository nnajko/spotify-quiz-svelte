import { error } from '@sveltejs/kit';
import { apiGet } from '$lib/server/api';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary } from '$lib/types/api';
import { getSeason } from '$lib/seasons';

const SEASON_CACHE_MS = 60_000;

/**
 * Evergreen season page (/julquiz, /midsommarquiz …): copy from i18n plus the curated quizzes
 * from the backoffice. Rendered on the server for crawlers; the list may be empty off-season.
 */
export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const season = getSeason(params.season);
	if (!season) error(404, 'Not found');

	const response = await apiGet<PublicQuizSummary[]>(`/api/seasons/${encodeURIComponent(season.slug)}/quizzes`, {
		cacheMs: SEASON_CACHE_MS
	});
	const loadFailed = !response.ok;
	const quizzes = response.data ?? [];

	// Same for every visitor, like the landing page.
	if (!loadFailed) {
		setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' });
	}

	// Server time, so "in season" badges and countdowns render the same on the server and client.
	return { slug: season.slug, quizzes, now: Date.now() };
};
