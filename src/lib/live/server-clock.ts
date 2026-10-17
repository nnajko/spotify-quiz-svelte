/**
 * Timing that follows the server's clock. The server sends `serverNow` with every live view and
 * `questionOpenedAt` while a multiple-choice question is open; with the offset between the two
 * clocks the countdown and the song stay in step on every device, whatever its own clock says.
 */

let offsetMs = 0;

/** Call with each view's serverNow (ISO). Network latency makes this a little behind, never ahead. */
export function syncServerClock(serverNow: string | null | undefined): void {
	if (!serverNow) return;
	const server = Date.parse(serverNow);
	if (Number.isFinite(server)) offsetMs = server - Date.now();
}

/** The server's current time in ms, estimated from this device's clock. */
export function serverNowMs(): number {
	return Date.now() + offsetMs;
}

/** Seconds since the question opened on the server, or null. */
export function elapsedSince(openedAt: string | null | undefined): number | null {
	if (!openedAt) return null;
	const opened = Date.parse(openedAt);
	return Number.isFinite(opened) ? Math.max(0, (serverNowMs() - opened) / 1000) : null;
}
