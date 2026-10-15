import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary } from '$lib/types/api';
import { getSeason } from '$lib/seasons';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

/**
 * Evergreen season page (/julquiz, /midsommarquiz …): copy from i18n plus the curated quizzes
 * from the backoffice. Rendered on the server for crawlers; the list may be empty off-season.
 */
export const load: PageServerLoad = async ({ params, fetch, setHeaders }) => {
	const season = getSeason(params.season);
	if (!season) error(404, 'Not found');

	let quizzes: PublicQuizSummary[] = [];
	let loadFailed = false;
	try {
		const response = await fetch(`${API_URL}/api/seasons/${encodeURIComponent(season.slug)}/quizzes`);
		if (response.ok) quizzes = (await response.json()) as PublicQuizSummary[];
		else loadFailed = true;
	} catch {
		loadFailed = true;
	}

	// Same for every visitor, like the landing page.
	if (!loadFailed) {
		setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' });
	}

	// Server time, so "in season" badges and countdowns render the same on the server and client.
	return { slug: season.slug, quizzes, now: Date.now() };
};
