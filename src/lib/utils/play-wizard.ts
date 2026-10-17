/**
 * The play wizard (/spela): who plays, how (only when playing together), and what. Each answer is a
 * path segment with a Swedish slug, so every step has its own URL and back/forward just work:
 * /spela → /spela/tillsammans → /spela/tillsammans/mobil → /spela/tillsammans/mobil/musik.
 */

export type PlayWho = 'solo' | 'group';
export type PlayHow = 'phones' | 'paper';
export type PlayType = 'music' | 'trivia';

export interface PlayChoice {
	who: PlayWho | null;
	/** Only for group play; solo is always in the browser. */
	how: PlayHow | null;
	type: PlayType | null;
}

const WHO_SLUGS: Record<PlayWho, string> = { solo: 'sjalv', group: 'tillsammans' };
const HOW_SLUGS: Record<PlayHow, string> = { phones: 'mobil', paper: 'papper' };
const TYPE_SLUGS: Record<PlayType, string> = { music: 'musik', trivia: 'fragesport' };

function fromSlug<T extends string>(slugs: Record<T, string>, slug: string | undefined): T | null {
	if (!slug) return null;
	return (Object.keys(slugs) as T[]).find((key) => slugs[key] === slug) ?? null;
}

/**
 * Reads the wizard's path segments. Returns null for anything that isn't a valid path (unknown
 * slugs, extra segments, a "how" step for solo play), so the route can answer 404.
 */
export function parsePlayPath(path: string): PlayChoice | null {
	const segments = path.split('/').filter(Boolean);
	const choice: PlayChoice = { who: null, how: null, type: null };
	if (segments.length === 0) return choice;

	choice.who = fromSlug(WHO_SLUGS, segments[0]);
	if (!choice.who) return null;

	let next = 1;
	if (choice.who === 'group' && segments.length > 1) {
		choice.how = fromSlug(HOW_SLUGS, segments[1]);
		if (!choice.how) return null;
		next = 2;
	}
	if (segments.length > next) {
		// Group play picks the how before the what
		if (choice.who === 'group' && !choice.how) return null;
		choice.type = fromSlug(TYPE_SLUGS, segments[next]);
		if (!choice.type) return null;
		next++;
	}
	return segments.length === next ? choice : null;
}

/** The URL for a (partial) choice. */
export function playPath(choice: Partial<PlayChoice>): string {
	const parts = ['/spela'];
	if (!choice.who) return parts.join('/');
	parts.push(WHO_SLUGS[choice.who]);
	if (choice.who === 'group') {
		if (!choice.how) return parts.join('/');
		parts.push(HOW_SLUGS[choice.how]);
	}
	if (choice.type) parts.push(TYPE_SLUGS[choice.type]);
	return parts.join('/');
}

/** The question to answer next, or 'source' when every choice is made. */
export type PlayStep = 'who' | 'how' | 'type' | 'source';

export function currentStep(choice: PlayChoice): PlayStep {
	if (!choice.who) return 'who';
	if (choice.who === 'group' && !choice.how) return 'how';
	if (!choice.type) return 'type';
	return 'source';
}

/** Where "make your own" leads for a quiz type; trivia can carry a topic (e.g. an empty search). */
export function createTarget(type: PlayType, topic?: string): string {
	if (type === 'music') return '/quizzes/new';
	const query = new URLSearchParams({ kind: 'trivia' });
	const trimmed = topic?.trim();
	if (trimmed) query.set('topic', trimmed.slice(0, 100));
	return `/quizzes/new?${query}`;
}

/** Where a picked quiz is played, depending on the choices. */
export function quizTarget(choice: PlayChoice, quizId: string): string {
	if (choice.who === 'solo') return `/play/${quizId}?start=1`;
	if (choice.how === 'paper') return `/host/${quizId}?mode=single&print=1`;
	return `/host/${quizId}?mode=phones`;
}

const STORAGE_KEY = 'quizlas_play_choice';

/** The last complete choice, so step 1 can offer "Fortsätt där du var". Convenience only. */
export function readLastChoice(): PlayChoice | null {
	try {
		const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const choice = parsePlayPath(String(JSON.parse(raw)));
		return choice && currentStep(choice) === 'source' ? choice : null;
	} catch {
		return null;
	}
}

export function rememberChoice(choice: PlayChoice): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(playPath(choice).replace(/^\/spela/, '')));
	} catch {
		// Storage blocked: nothing is remembered
	}
}
