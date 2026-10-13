/**
 * Browser-side helpers for the daily challenge: the anonymous player id and the stats that
 * anonymous players keep locally (logged-in players get theirs from the server).
 * Every storage access is wrapped: private mode or blocked storage must never break the game.
 */

const PLAYER_KEY = 'quizlas_daily_player';
const STATS_KEY = 'quizlas_daily_stats';
export const SONG_COUNT = 5;

export interface LocalDailyStats {
	played: number;
	currentStreak: number;
	maxStreak: number;
	distribution: number[];
	lastPlayedNumber: number | null;
}

const emptyStats = (): LocalDailyStats => ({
	played: 0,
	currentStreak: 0,
	maxStreak: 0,
	distribution: new Array(SONG_COUNT + 1).fill(0),
	lastPlayedNumber: null
});

let memoryPlayerKey: string | null = null;

/** Random id for this browser, so anonymous progress survives a reload. */
export function getPlayerKey(): string {
	try {
		const existing = localStorage.getItem(PLAYER_KEY);
		if (existing && /^[A-Za-z0-9-]{8,64}$/.test(existing)) return existing;
		const key = crypto.randomUUID();
		localStorage.setItem(PLAYER_KEY, key);
		return key;
	} catch {
		memoryPlayerKey ??= crypto.randomUUID();
		return memoryPlayerKey;
	}
}

export function readLocalStats(): LocalDailyStats {
	try {
		const raw = localStorage.getItem(STATS_KEY);
		if (!raw) return emptyStats();
		const parsed = JSON.parse(raw) as Partial<LocalDailyStats>;
		const stats = { ...emptyStats(), ...parsed };
		if (!Array.isArray(stats.distribution) || stats.distribution.length !== SONG_COUNT + 1) {
			stats.distribution = emptyStats().distribution;
		}
		return stats;
	} catch {
		return emptyStats();
	}
}

/**
 * Records a completed challenge once. Streaks continue when the previous completed challenge
 * was the day before (consecutive challenge numbers).
 */
export function recordLocalResult(number: number, score: number): LocalDailyStats {
	const stats = readLocalStats();
	if (stats.lastPlayedNumber !== null && stats.lastPlayedNumber >= number) return stats;

	stats.played += 1;
	stats.distribution[Math.max(0, Math.min(SONG_COUNT, score))] += 1;
	stats.currentStreak = stats.lastPlayedNumber === number - 1 ? stats.currentStreak + 1 : 1;
	stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
	stats.lastPlayedNumber = number;

	try {
		localStorage.setItem(STATS_KEY, JSON.stringify(stats));
	} catch {
		// Storage unavailable: stats just aren't remembered.
	}
	return stats;
}

/** The streak shown today: broken if the last completed challenge is older than yesterday's. */
export function currentLocalStreak(stats: LocalDailyStats, todayNumber: number): number {
	if (stats.lastPlayedNumber === null) return 0;
	return stats.lastPlayedNumber >= todayNumber - 1 ? stats.currentStreak : 0;
}

const SQUARES: Record<string, string> = { B: '🟩', A: '🟨', T: '🟨', N: '🟥', _: '⬜' };

/** "🟩🟩🟥🟩🟩" for a marks string like "BBNBB". */
export function marksToSquares(marks: string): string {
	return [...marks].map((m) => SQUARES[m] ?? '⬜').join('');
}
