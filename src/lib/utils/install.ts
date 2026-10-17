/**
 * "Lägg till Quizlas på hemskärmen": shown once a user has finished their first game. Pages call
 * markGamePlayed() when a game ends (solo results, host summary, player end screen); the
 * InstallPrompt component in the root layout listens for it.
 */

const GAMES_PLAYED_KEY = 'quizlas_games_played';
const DISMISSED_KEY = 'quizlas_install_dismissed';
export const GAME_PLAYED_EVENT = 'quizlas:game-played';

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Private mode: the prompt just shows again next time
	}
}

/** Call when a game has finished on this device. Safe to call more than once per game. */
export function markGamePlayed() {
	if (typeof window === 'undefined') return;
	write(GAMES_PLAYED_KEY, String(gamesPlayed() + 1));
	window.dispatchEvent(new Event(GAME_PLAYED_EVENT));
}

export function gamesPlayed(): number {
	return Number(read(GAMES_PLAYED_KEY)) || 0;
}

export function isInstallDismissed(): boolean {
	return read(DISMISSED_KEY) === '1';
}

export function dismissInstall() {
	write(DISMISSED_KEY, '1');
}

/** Already opened from the home screen (or an installed app window). */
export function isStandalone(): boolean {
	if (typeof window === 'undefined') return false;
	return (
		window.matchMedia('(display-mode: standalone)').matches ||
		(navigator as Navigator & { standalone?: boolean }).standalone === true
	);
}

/** iPhone/iPad Safari, which has no install event; we show the share-sheet steps instead. */
export function isIosSafari(): boolean {
	if (typeof navigator === 'undefined') return false;
	const ua = navigator.userAgent;
	const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
	return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}
