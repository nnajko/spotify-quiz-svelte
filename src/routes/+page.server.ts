import { env } from '$env/dynamic/public';
import { apiGet } from '$lib/server/api';
import type { PageServerLoad } from './$types';
import type { PartyDecades, PublicQuizSummary, PublicQuizzesResponse, Quiz } from '$lib/types/api';
import type { DemoQuizData, DemoQuestion } from '$lib/components/app/demo-quiz';
import { activeSeasons, seasonYear } from '$lib/seasons';

const DEMO_QUESTION_COUNT = 3;
/** "Populära quiz just nu": how many cards, and the fewest worth showing a section for. */
const POPULAR_COUNT = 6;
const POPULAR_MIN = 3;
/** Both lists are shared by the demo and the popular section, so the in-process cache serves them once. */
const LATEST_URL = `/api/quizzes/public?page=1&pageSize=${POPULAR_COUNT}`;
const TOP_RATED_URL = `/api/quizzes/public?page=1&pageSize=${POPULAR_COUNT}&sort=top_rated`;
/** How many candidate quizzes to open before giving up on finding one with enough previews. */
const MAX_CANDIDATES = 4;
/** Lists and quizzes behind the landing page are the same for everyone; a short cache is plenty. */
const LIST_CACHE_MS = 60_000;
/** The chosen demo changes rarely; recompute it every few minutes. */
const DEMO_CACHE_MS = 5 * 60_000;
/** The social-proof totals are recounted hourly by the API; no need to ask more often. */
const STATS_CACHE_MS = 60 * 60_000;
/** Below this the numbers are better left unsaid. */
const MIN_STAT = 100;

let demoCache: { value: DemoQuizData | null; expires: number } | null = null;
let demoInFlight: Promise<DemoQuizData | null> | null = null;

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
 * published quiz (then the newest ones) that has at least three songs with previews. Candidates
 * are fetched in parallel; the first usable one in priority order wins.
 */
async function computeDemo(): Promise<DemoQuizData | null> {
	const [latest, topRated] = await Promise.all([
		apiGet<PublicQuizzesResponse>(LATEST_URL, { cacheMs: LIST_CACHE_MS }),
		apiGet<PublicQuizzesResponse>(TOP_RATED_URL, { cacheMs: LIST_CACHE_MS })
	]);

	const candidateIds: string[] = [];
	if (env.PUBLIC_DEMO_QUIZ_ID) candidateIds.push(env.PUBLIC_DEMO_QUIZ_ID);
	for (const quiz of [...(topRated.data?.items ?? []), ...(latest.data?.items ?? [])] as PublicQuizSummary[]) {
		if (!candidateIds.includes(quiz.id)) candidateIds.push(quiz.id);
	}

	const quizzes = await Promise.all(
		candidateIds
			.slice(0, MAX_CANDIDATES)
			.map((id) => apiGet<Quiz>(`/api/quizzes/${encodeURIComponent(id)}/public`, { cacheMs: LIST_CACHE_MS }))
	);
	for (const { data: quiz } of quizzes) {
		if (!quiz?.isPublic) continue;
		const demo = toDemo(quiz);
		if (demo) return demo;
	}
	return null;
}

/** The demo is the same for every visitor, so it's computed at most every few minutes. */
async function loadDemo(): Promise<DemoQuizData | null> {
	if (demoCache && demoCache.expires > Date.now()) return demoCache.value;
	demoInFlight ??= computeDemo()
		.then((value) => {
			// No demo (API down or no suitable quiz): retry sooner.
			demoCache = { value, expires: Date.now() + (value ? DEMO_CACHE_MS : 30_000) };
			return value;
		})
		.finally(() => {
			demoInFlight = null;
		});
	return demoInFlight;
}

/**
 * "Populära quiz just nu": best rated first (top_rated only lists quizzes with enough votes), then
 * filled up with the newest. Null when there are too few to make a section worthwhile.
 */
async function loadPopular(): Promise<PublicQuizSummary[] | null> {
	const [topRated, latest] = await Promise.all([
		apiGet<PublicQuizzesResponse>(TOP_RATED_URL, { cacheMs: LIST_CACHE_MS }),
		apiGet<PublicQuizzesResponse>(LATEST_URL, { cacheMs: LIST_CACHE_MS })
	]);
	const quizzes: PublicQuizSummary[] = [];
	for (const quiz of [...(topRated.data?.items ?? []), ...(latest.data?.items ?? [])]) {
		if (quizzes.length === POPULAR_COUNT) break;
		if (!quizzes.some((q) => q.id === quiz.id)) quizzes.push(quiz);
	}
	return quizzes.length >= POPULAR_MIN ? quizzes : null;
}

export const load: PageServerLoad = async ({ setHeaders }) => {
	// Landing is identical for every visitor — let the CDN / browser serve it. s-maxage=60
	// keeps the homepage fresh enough that newly-approved quizzes appear within a minute,
	// while stale-while-revalidate=600 means we keep serving stale HTML for up to 10 min
	// after expiry while a background revalidation refreshes it. Translates the 0.75s TTFB
	// into a near-instant edge hit for repeat / crawler traffic.
	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600'
	});

	const [demo, popular, stats, partyDecades] = await Promise.all([
		loadDemo(),
		loadPopular(),
		apiGet<{ quizzesCreated: number; plays: number }>('/api/stats/public', { cacheMs: STATS_CACHE_MS }),
		// The Party tab's decade chips (the API caches the counts for an hour too)
		apiGet<PartyDecades>('/api/party/decades', { cacheMs: STATS_CACHE_MS })
	]);
	const proof =
		stats.data && stats.data.quizzesCreated >= MIN_STAT && stats.data.plays >= MIN_STAT ? stats.data : null;

	// The season that's running (first in calendar order), computed here so the server and the
	// client render the same line above the hero.
	const now = new Date();
	const season = activeSeasons(now)[0];
	const activeSeason = season ? { slug: season.slug, year: seasonYear(season, now) } : null;

	return { demo, popular, activeSeason, proof, partyDecades: partyDecades.data ?? null };
};
