import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { CollectionPage } from '$lib/api/collections';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';
const PAGE_SIZE = 12;
const MAX_PAGE = 1000;
const SLUG_PATTERN = /^[a-z0-9-]{1,50}$/;

export const load: PageServerLoad = async ({ params, url, fetch, setHeaders }) => {
	const slug = params.collection.toLowerCase();
	if (!SLUG_PATTERN.test(slug)) {
		error(404, 'Collection not found');
	}

	const pageParam = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(pageParam) ? Math.min(Math.max(pageParam, 1), MAX_PAGE) : 1;

	let response: Response;
	try {
		response = await fetch(`${API_URL}/api/collections/${encodeURIComponent(slug)}?page=${page}&pageSize=${PAGE_SIZE}`);
	} catch {
		error(503, 'Collection temporarily unavailable');
	}

	if (response.status === 404) {
		error(404, 'Collection not found');
	}
	if (!response.ok) {
		error(503, 'Collection temporarily unavailable');
	}

	const data: CollectionPage = await response.json();

	// A page number past the end is a soft 404 otherwise.
	if (page > 1 && data.quizzes.items.length === 0) {
		error(404, 'Page not found');
	}

	setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' });
	return { collection: data.collection, quizzes: data.quizzes, page };
};
