import { apiGet } from '$lib/server/api';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary, PublicQuizzesResponse, PublicQuizSort, QuizKind } from '$lib/types/api';
import { activeSeasons, seasonYear } from '$lib/seasons';

const EXPLORE_PAGE_SIZE = 12;
const MAX_PAGE = 1000;
const MAX_SEARCH_LENGTH = 100;

/** Only the unfiltered first pages are the same for every visitor; those get a short shared cache. */
const CACHED_PAGES = 5;
const LIST_CACHE_MS = 60_000;

/**
 * Server-renders the first page of /explore (or ?page=N) so crawlers and no-JS visitors get real
 * quiz links. Supported params: page, q (search), sort=top_rated, kind=Music|Trivia.
 */
export const load: PageServerLoad = async ({ url, setHeaders }) => {
	const pageParam = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(pageParam) ? Math.min(Math.max(pageParam, 1), MAX_PAGE) : 1;
	const search = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
	const sort: PublicQuizSort = url.searchParams.get('sort') === 'top_rated' ? 'top_rated' : 'latest';
	// ?kind=Music or ?kind=Trivia (the footer links to Frågesport); anything else means all kinds.
	const kindParam = url.searchParams.get('kind')?.toLowerCase();
	const kind: QuizKind | null = kindParam === 'music' ? 'Music' : kindParam === 'trivia' ? 'Trivia' : null;

	const query = new URLSearchParams({ page: String(page), pageSize: String(EXPLORE_PAGE_SIZE) });
	if (search) query.set('search', search);
	if (sort !== 'latest') query.set('sort', sort);
	if (kind) query.set('kind', kind);

	// The unfiltered listing is identical for every visitor, so let the CDN cache it like the
	// landing page. Filtered/searched variants aren't cached (and are noindex'ed by the page).
	const isFiltered = Boolean(search) || sort !== 'latest' || kind !== null;
	const { data: quizzes } = await apiGet<PublicQuizzesResponse>(`/api/quizzes/public?${query}`, {
		cacheMs: !isFiltered && page <= CACHED_PAGES ? LIST_CACHE_MS : undefined
	});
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
		kind,
		// Seasons running today, for the row at the top (computed here to avoid a hydration mismatch).
		activeSeasons: activeSeasons().map((season) => ({ slug: season.slug, year: seasonYear(season) }))
	};
};
