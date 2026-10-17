/**
 * Keeps the screen awake while a game is running (Screen Wake Lock API). Browsers drop the lock
 * when the page is hidden, so it is taken again when the page becomes visible. Silently does
 * nothing where the API is missing or refused (e.g. low battery).
 */
export function createWakeLock() {
	let sentinel: WakeLockSentinel | null = null;
	let wanted = false;

	async function acquire() {
		if (!wanted || sentinel || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
		if (document.visibilityState !== 'visible') return;
		try {
			sentinel = await navigator.wakeLock.request('screen');
			sentinel.addEventListener('release', () => {
				sentinel = null;
			});
		} catch {
			sentinel = null;
		}
	}

	function onVisibility() {
		if (document.visibilityState === 'visible') void acquire();
	}

	return {
		/** Turns the lock on or off; safe to call repeatedly. */
		set(on: boolean) {
			if (typeof document === 'undefined' || on === wanted) return;
			wanted = on;
			if (on) {
				document.addEventListener('visibilitychange', onVisibility);
				void acquire();
			} else {
				document.removeEventListener('visibilitychange', onVisibility);
				const current = sentinel;
				sentinel = null;
				current?.release().catch(() => {});
			}
		}
	};
}
