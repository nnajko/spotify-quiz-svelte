import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary, PublicQuizzesResponse, PublicQuizSort } from '$lib/types/api';
import { activeSeasons, seasonYear } from '$lib/seasons';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';
const EXPLORE_PAGE_SIZE = 12;
const MAX_PAGE = 1000;
const MAX_SEARCH_LENGTH = 100;

async function getJson<T>(fetchFn: typeof fetch, path: string): Promise<T | null> {
	try {
		const response = await fetchFn(`${API_URL}${path}`);
		return response.ok ? ((await response.json()) as T) : null;
	} catch {
		return null;
	}
}

/**
 * Server-renders the first page of /explore (or ?page=N) so crawlers and no-JS visitors get real
 * quiz links. Supported params: page, q (search), sort=top_rated.
 */
export const load: PageServerLoad = async ({ fetch, url, setHeaders }) => {
	const pageParam = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(pageParam) ? Math.min(Math.max(pageParam, 1), MAX_PAGE) : 1;
	const search = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
	const sort: PublicQuizSort = url.searchParams.get('sort') === 'top_rated' ? 'top_rated' : 'latest';

	const query = new URLSearchParams({ page: String(page), pageSize: String(EXPLORE_PAGE_SIZE) });
	if (search) query.set('search', search);
	if (sort !== 'latest') query.set('sort', sort);

	const quizzes = await getJson<PublicQuizzesResponse>(fetch, `/api/quizzes/public?${query}`);

	// The unfiltered listing is identical for every visitor, so let the CDN cache it like the
	// landing page. Filtered/searched variants aren't cached (and are noindex'ed by the page).
	const isFiltered = Boolean(search) || sort !== 'latest';
	if (!isFiltered && quizzes) {
		setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' });
	}

	return {
		quizzes: quizzes?.items ?? ([] as PublicQuizSummary[]),
		totalCount: quizzes?.totalCount ?? 0,
		page: quizzes?.page ?? page,
		hasNextPage: quizzes?.hasNextPage ?? false,
		loadFailed: quizzes === null,
		search,
		sort,
		// Seasons running today, for the row at the top (computed here to avoid a hydration mismatch).
		activeSeasons: activeSeasons().map((season) => ({ slug: season.slug, year: seasonYear(season) }))
	};
};
