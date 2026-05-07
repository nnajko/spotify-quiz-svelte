import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary } from '$lib/types/api';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';
const PAGE_SIZE = 6;

interface PublicQuizzesResponse {
	items: PublicQuizSummary[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

export const load: PageServerLoad = async ({ fetch, setHeaders }) => {
	// Landing is identical for every visitor — let the CDN / browser serve it. s-maxage=60
	// keeps the homepage fresh enough that newly-approved quizzes appear within a minute,
	// while stale-while-revalidate=600 means we keep serving stale HTML for up to 10 min
	// after expiry while a background revalidation refreshes it. Translates the 0.75s TTFB
	// into a near-instant edge hit for repeat / crawler traffic.
	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600'
	});

	try {
		const response = await fetch(
			`${API_URL}/api/quizzes/public?page=1&pageSize=${PAGE_SIZE}`
		);

		if (!response.ok) {
			return {
				quizzes: [] as PublicQuizSummary[],
				totalCount: 0,
				hasNextPage: false,
				page: 1
			};
		}

		const data: PublicQuizzesResponse = await response.json();

		return {
			quizzes: data.items,
			totalCount: data.totalCount,
			hasNextPage: data.hasNextPage,
			page: data.page
		};
	} catch {
		return {
			quizzes: [] as PublicQuizSummary[],
			totalCount: 0,
			hasNextPage: false,
			page: 1
		};
	}
};
