import { env } from '$env/dynamic/public';
import type { RequestHandler } from './$types';

const SITE_URL = 'https://www.quizlas.se';
const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

interface PublicQuizSummary {
	id: string;
	title: string;
	createdAt: string;
	creatorUsername?: string | null;
}

interface PublicQuizzesResponse {
	items: PublicQuizSummary[];
	totalCount: number;
	hasNextPage: boolean;
}

// Static pages with their priorities and change frequencies
const staticPages = [
	{ path: '/', priority: '1.0', changefreq: 'weekly' },
	{ path: '/explore', priority: '0.8', changefreq: 'weekly' },
	{ path: '/quick-play', priority: '0.7', changefreq: 'monthly' },
	{ path: '/guide', priority: '0.7', changefreq: 'monthly' },
	{ path: '/login', priority: '0.6', changefreq: 'monthly' },
	{ path: '/register', priority: '0.6', changefreq: 'monthly' },
	{ path: '/contact', priority: '0.5', changefreq: 'monthly' },
	{ path: '/forgot-password', priority: '0.4', changefreq: 'monthly' },
	{ path: '/check-email', priority: '0.3', changefreq: 'monthly' },
	{ path: '/privacy', priority: '0.3', changefreq: 'yearly' },
	{ path: '/terms', priority: '0.3', changefreq: 'yearly' }
];

async function fetchAllPublicQuizzes(): Promise<PublicQuizSummary[]> {
	const allQuizzes: PublicQuizSummary[] = [];
	let page = 1;
	const pageSize = 100;
	let hasMore = true;

	while (hasMore) {
		try {
			const response = await fetch(
				`${API_URL}/api/quizzes/public?page=${page}&pageSize=${pageSize}`
			);

			if (!response.ok) {
				console.error(`Failed to fetch public quizzes: ${response.status}`);
				break;
			}

			const data: PublicQuizzesResponse = await response.json();
			allQuizzes.push(...data.items);
			hasMore = data.hasNextPage;
			page++;

			// Safety limit to prevent infinite loops
			if (page > 100) break;
		} catch (error) {
			console.error('Error fetching public quizzes for sitemap:', error);
			break;
		}
	}

	return allQuizzes;
}

function formatDate(dateString: string): string {
	const date = new Date(dateString);
	return date.toISOString().split('T')[0]; // YYYY-MM-DD format
}

function escapeXml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

export const GET: RequestHandler = async () => {
	const publicQuizzes = await fetchAllPublicQuizzes();
	const today = new Date().toISOString().split('T')[0];

	let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
	xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

	// Add static pages
	for (const page of staticPages) {
		xml += '  <url>\n';
		xml += `    <loc>${escapeXml(SITE_URL + page.path)}</loc>\n`;
		xml += `    <lastmod>${today}</lastmod>\n`;
		xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
		xml += `    <priority>${page.priority}</priority>\n`;
		xml += '  </url>\n';
	}

	// Add public quiz pages
	for (const quiz of publicQuizzes) {
		xml += '  <url>\n';
		xml += `    <loc>${escapeXml(SITE_URL + '/quiz/' + quiz.id)}</loc>\n`;
		xml += `    <lastmod>${formatDate(quiz.createdAt)}</lastmod>\n`;
		xml += `    <changefreq>monthly</changefreq>\n`;
		xml += `    <priority>0.7</priority>\n`;
		xml += '  </url>\n';
	}

	// Add creator profile pages — derive distinct usernames from the public-quiz response.
	const usernames = new Set<string>();
	for (const quiz of publicQuizzes) {
		if (quiz.creatorUsername) {
			usernames.add(quiz.creatorUsername);
		}
	}
	for (const username of usernames) {
		xml += '  <url>\n';
		xml += `    <loc>${escapeXml(SITE_URL + '/u/' + username)}</loc>\n`;
		xml += `    <lastmod>${today}</lastmod>\n`;
		xml += `    <changefreq>weekly</changefreq>\n`;
		xml += `    <priority>0.5</priority>\n`;
		xml += '  </url>\n';
	}

	xml += '</urlset>';

	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml',
			'Cache-Control': 'max-age=3600' // Cache for 1 hour
		}
	});
};
