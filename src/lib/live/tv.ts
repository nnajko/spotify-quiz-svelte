/**
 * "Visa på TV" helpers shared by the TV page, the phone pairing page and the host screen.
 */

/** Same alphabet and length as join codes (no 0/O, 1/I/L). */
export const TV_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

export function normalizeTvCode(value: string): string {
	return value.replace(/[\s-]+/g, '').toUpperCase().slice(0, 6);
}

/** The TV remembers its screen so it can resume after the browser sleeps or reloads. */
const TV_SCREEN_KEY = 'quizlas_tv_screen';

export interface StoredTvScreen {
	screenId: string;
	screenKey: string;
}

export function readTvScreen(): StoredTvScreen | null {
	try {
		const raw = localStorage.getItem(TV_SCREEN_KEY);
		return raw ? (JSON.parse(raw) as StoredTvScreen) : null;
	} catch {
		return null;
	}
}

export function writeTvScreen(value: StoredTvScreen | null) {
	try {
		if (value) localStorage.setItem(TV_SCREEN_KEY, JSON.stringify(value));
		else localStorage.removeItem(TV_SCREEN_KEY);
	} catch {
		// Storage blocked: the TV simply gets a new code after a reload
	}
}

/**
 * The host's running phone-mode game, kept in localStorage so that scanning the TV's QR code
 * (which opens a new tab on the phone) can pair the TV with it. Expires with the game.
 */
const ACTIVE_HOST_GAME_KEY = 'quizlas_active_host_game';
const ACTIVE_HOST_GAME_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export interface ActiveHostGame {
	quizId: string;
	code: string;
	hostKey: string;
	savedAt: number;
}

export function readActiveHostGame(quizId?: string): ActiveHostGame | null {
	try {
		const raw = localStorage.getItem(ACTIVE_HOST_GAME_KEY);
		if (!raw) return null;
		const game = JSON.parse(raw) as ActiveHostGame;
		if (Date.now() - game.savedAt > ACTIVE_HOST_GAME_MAX_AGE_MS) return null;
		if (quizId && game.quizId !== quizId) return null;
		return game;
	} catch {
		return null;
	}
}

export function writeActiveHostGame(quizId: string, session: { code: string; hostKey: string } | null) {
	try {
		if (session) {
			const game: ActiveHostGame = { quizId, code: session.code, hostKey: session.hostKey, savedAt: Date.now() };
			localStorage.setItem(ACTIVE_HOST_GAME_KEY, JSON.stringify(game));
		} else if (readActiveHostGame(quizId)) {
			localStorage.removeItem(ACTIVE_HOST_GAME_KEY);
		}
	} catch {
		// Storage blocked: pairing by typing the code in the host screen still works
	}
}
