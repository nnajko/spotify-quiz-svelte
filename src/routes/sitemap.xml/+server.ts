import { env } from '$env/dynamic/public';
import type { RequestHandler } from './$types';

const SITE_URL = 'https://www.quizlas.se';
const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

/** The public listing API clamps pageSize to 50. */
const PAGE_SIZE = 50;
/** Upper bound on pages fetched (10 000 quizzes) so a broken API can't make this run forever. */
const MAX_PAGES = 200;
/** Parallel requests to the API while building the sitemap. */
const CONCURRENCY = 4;

interface PublicQuizSummary {
	id: string;
	createdAt: string;
	/** Last approval time; content edits require re-approval, so this marks the last content change. */
	publishedAt?: string | null;
	creatorUsername?: string | null;
}

interface PublicQuizzesResponse {
	items: PublicQuizSummary[];
	totalCount: number;
	hasNextPage: boolean;
}

/**
 * Indexable public pages. No lastmod: Google ignores lastmod values that don't reflect real
 * content changes, and these pages don't track one.
 */
const staticPages = [
	{ path: '/', priority: '1.0', changefreq: 'daily' },
	{ path: '/explore', priority: '0.8', changefreq: 'daily' },
	{ path: '/daily', priority: '0.8', changefreq: 'daily' },
	{ path: '/quick-play', priority: '0.7', changefreq: 'weekly' },
	{ path: '/foretag', priority: '0.8', changefreq: 'monthly' },
	{ path: '/guide', priority: '0.6', changefreq: 'monthly' },
	{ path: '/contact', priority: '0.4', changefreq: 'yearly' },
	{ path: '/privacy', priority: '0.3', changefreq: 'yearly' },
	{ path: '/terms', priority: '0.3', changefreq: 'yearly' }
];

async function fetchPage(page: number): Promise<PublicQuizzesResponse | null> {
	try {
		const response = await fetch(`${API_URL}/api/quizzes/public?page=${page}&pageSize=${PAGE_SIZE}`);
		if (!response.ok) {
			console.error(`Sitemap: failed to fetch public quizzes page ${page}: ${response.status}`);
			return null;
		}
		return (await response.json()) as PublicQuizzesResponse;
	} catch (error) {
		console.error(`Sitemap: error fetching public quizzes page ${page}:`, error);
		return null;
	}
}

async function fetchAllPublicQuizzes(): Promise<PublicQuizSummary[]> {
	const first = await fetchPage(1);
	if (!first) return [];

	const totalPages = Math.min(Math.ceil(first.totalCount / PAGE_SIZE), MAX_PAGES);
	const quizzes = [...first.items];

	for (let start = 2; start <= totalPages; start += CONCURRENCY) {
		const batch = Array.from(
			{ length: Math.min(CONCURRENCY, totalPages - start + 1) },
			(_, i) => fetchPage(start + i)
		);
		for (const page of await Promise.all(batch)) {
			if (page) quizzes.push(...page.items);
		}
	}

	return quizzes;
}

interface CollectionSummary {
	slug: string;
	quizCount: number;
}

/** Featured themed collections (server-rendered at /explore/{slug}); empty ones are skipped. */
async function fetchCollections(): Promise<CollectionSummary[]> {
	try {
		const response = await fetch(`${API_URL}/api/collections`);
		if (!response.ok) {
			console.error(`Sitemap: failed to fetch collections: ${response.status}`);
			return [];
		}
		const collections = (await response.json()) as CollectionSummary[];
		return collections.filter((c) => c.quizCount > 0);
	} catch (error) {
		console.error('Sitemap: error fetching collections:', error);
		return [];
	}
}

function lastModified(quiz: PublicQuizSummary): string {
	return quiz.publishedAt ?? quiz.createdAt;
}

function formatDate(dateString: string): string {
	return new Date(dateString).toISOString().split('T')[0]; // YYYY-MM-DD
}

function escapeXml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

function urlEntry(path: string, changefreq: string, priority: string, lastmod?: string): string {
	let xml = '  <url>\n';
	xml += `    <loc>${escapeXml(SITE_URL + path)}</loc>\n`;
	if (lastmod) xml += `    <lastmod>${lastmod}</lastmod>\n`;
	xml += `    <changefreq>${changefreq}</changefreq>\n`;
	xml += `    <priority>${priority}</priority>\n`;
	xml += '  </url>\n';
	return xml;
}

export const GET: RequestHandler = async () => {
	const [publicQuizzes, collections] = await Promise.all([fetchAllPublicQuizzes(), fetchCollections()]);

	let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
	xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

	for (const page of staticPages) {
		xml += urlEntry(page.path, page.changefreq, page.priority);
	}

	for (const collection of collections) {
		xml += urlEntry(`/explore/${encodeURIComponent(collection.slug)}`, 'weekly', '0.7');
	}

	// Public quiz pages; a profile's lastmod is its newest published quiz.
	const profileLastmod = new Map<string, string>();
	for (const quiz of publicQuizzes) {
		const modified = lastModified(quiz);
		xml += urlEntry(`/quiz/${quiz.id}`, 'monthly', '0.7', formatDate(modified));

		if (quiz.creatorUsername) {
			const current = profileLastmod.get(quiz.creatorUsername);
			if (!current || new Date(modified) > new Date(current)) {
				profileLastmod.set(quiz.creatorUsername, modified);
			}
		}
	}

	for (const [username, modified] of profileLastmod) {
		xml += urlEntry(`/u/${encodeURIComponent(username)}`, 'weekly', '0.5', formatDate(modified));
	}

	xml += '</urlset>';

	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
		}
	});
};
