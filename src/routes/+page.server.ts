import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary, PublicQuizzesResponse, Quiz } from '$lib/types/api';
import type { DemoQuizData, DemoQuestion } from '$lib/components/app/demo-quiz';
import { activeSeasons, seasonYear } from '$lib/seasons';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';
const DEMO_QUESTION_COUNT = 3;
/** How many candidate quizzes to open before giving up on finding one with enough previews. */
const MAX_CANDIDATES = 4;

async function getJson<T>(fetchFn: typeof fetch, url: string): Promise<T | null> {
	try {
		const response = await fetchFn(url);
		return response.ok ? ((await response.json()) as T) : null;
	} catch {
		return null;
	}
}

/**
 * Trims a published quiz to what the landing demo needs: three questions whose songs have a
 * playable preview. Returns null when the quiz can't carry a meaningful demo.
 */
function toDemo(quiz: Quiz): DemoQuizData | null {
	const questions = quiz.sections.flatMap((s) => s.questions).filter((q) => q.song && q.answer);
	const withPreview = questions.filter((q) => q.song?.previewUrl);
	if (withPreview.length < DEMO_QUESTION_COUNT) return null;

	const picked: DemoQuestion[] = withPreview.slice(0, DEMO_QUESTION_COUNT).map((q) => ({
		question: q.question,
		answer: q.answer,
		artist: q.song!.artist,
		title: q.song!.title,
		previewUrl: q.song!.previewUrl ?? null,
		spotifyTrackId: q.song!.identifier
	}));

	return { id: quiz.id, title: quiz.title, questionCount: questions.length, questions: picked };
}

/**
 * Picks the quiz for the landing demo: PUBLIC_DEMO_QUIZ_ID when set, otherwise the best-rated
 * published quiz (then the newest ones) that has at least three songs with previews.
 */
async function loadDemo(fetchFn: typeof fetch, latest: PublicQuizSummary[]): Promise<DemoQuizData | null> {
	const candidateIds: string[] = [];
	if (env.PUBLIC_DEMO_QUIZ_ID) candidateIds.push(env.PUBLIC_DEMO_QUIZ_ID);

	const topRated = await getJson<PublicQuizzesResponse>(
		fetchFn,
		`${API_URL}/api/quizzes/public?page=1&pageSize=${MAX_CANDIDATES}&sort=top_rated`
	);
	for (const quiz of [...(topRated?.items ?? []), ...latest]) {
		if (!candidateIds.includes(quiz.id)) candidateIds.push(quiz.id);
	}

	for (const id of candidateIds.slice(0, MAX_CANDIDATES)) {
		const quiz = await getJson<Quiz>(fetchFn, `${API_URL}/api/quizzes/${encodeURIComponent(id)}/public`);
		if (!quiz?.isPublic) continue;
		const demo = toDemo(quiz);
		if (demo) return demo;
	}
	return null;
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

	const latest = await getJson<PublicQuizzesResponse>(fetch, `${API_URL}/api/quizzes/public?page=1&pageSize=3`);
	const demo = await loadDemo(fetch, latest?.items ?? []);

	// Promote the season that's running (first in calendar order), computed here so the server
	// and client render the same strip.
	const now = new Date();
	const season = activeSeasons(now)[0];
	const activeSeason = season ? { slug: season.slug, year: seasonYear(season, now) } : null;

	return { demo, activeSeason };
};
