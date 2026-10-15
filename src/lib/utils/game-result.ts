/**
 * Shareable quiz-night results: /resultat?k=p&p=2&n=9&s=140&q=<quizId>.
 * Only numbers and a quiz id travel in the link, so nobody can put their own text into the
 * page or its social preview image.
 */

/** p = a player's place, t = a team's place, h = the host sharing the night. */
export type GameResultKind = 'p' | 't' | 'h';

export interface GameResult {
	kind: GameResultKind;
	/** Place among `total` (players or teams). Null for the host. */
	place: number | null;
	/** Number of players (p, h) or teams (t). */
	total: number;
	score: number | null;
	/** Only set for published quizzes. */
	quizId: string | null;
}

// Live games allow 50 players and 8 teams; leave some headroom
const MAX_TOTAL = 100;
const MAX_SCORE = 100_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseBounded(value: string | null, min: number, max: number): number | null {
	if (value === null || !/^\d{1,6}$/.test(value)) return null;
	const n = Number(value);
	return n >= min && n <= max ? n : null;
}

export function parseGameResult(params: URLSearchParams): GameResult | null {
	const kind = params.get('k');
	if (kind !== 'p' && kind !== 't' && kind !== 'h') return null;

	const total = parseBounded(params.get('n'), 1, MAX_TOTAL);
	if (total === null) return null;

	let place: number | null = null;
	if (kind !== 'h') {
		place = parseBounded(params.get('p'), 1, total);
		if (place === null) return null;
	}

	const q = params.get('q');
	return {
		kind,
		place,
		total,
		score: kind === 'h' ? null : parseBounded(params.get('s'), 0, MAX_SCORE),
		quizId: q && UUID.test(q) ? q.toLowerCase() : null
	};
}

function toQuery(result: GameResult): string {
	const query = new URLSearchParams({ k: result.kind, n: String(result.total) });
	if (result.place !== null) query.set('p', String(result.place));
	if (result.score !== null) query.set('s', String(result.score));
	if (result.quizId) query.set('q', result.quizId);
	return query.toString();
}

export function gameResultPath(result: GameResult): string {
	return `/resultat?${toQuery(result)}`;
}

export function gameResultImagePath(result: GameResult): string {
	return `/og?type=game&${toQuery(result)}`;
}

/** Swedish ordinal: 1:a, 2:a, 3:e … 11:e, 12:e, 21:a, 22:a. */
export function svOrdinal(n: number): string {
	const lastTwo = n % 100;
	const last = n % 10;
	return `${n}:${(last === 1 || last === 2) && lastTwo !== 11 && lastTwo !== 12 ? 'a' : 'e'}`;
}
