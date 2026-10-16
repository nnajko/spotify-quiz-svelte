import { HubConnectionState } from '@microsoft/signalr';

/**
 * Time away from the game page (other tab or app, home screen, locked screen). The server
 * counts it only while a question is open and shows it to the host only.
 */

type Translate = (key: string, options: { values: Record<string, string | number> }) => string;

/** "1 min 05 s" or "12 s" via the awayTime.* texts; null for 0 so callers can show a dash. */
export function formatAway(seconds: number, t: Translate): string | null {
	const total = Math.max(0, Math.round(seconds));
	if (total === 0) return null;
	if (total < 60) return t('awayTime.seconds', { values: { seconds: total } });
	return t('awayTime.minutes', {
		values: { minutes: Math.floor(total / 60), seconds: String(total % 60).padStart(2, '0') }
	});
}

/**
 * What to do with the connection when the page becomes visible again. SignalR's automatic
 * reconnect waits between attempts (up to 30 s), so a phone coming back from the background
 * restarts at once instead of waiting for the next attempt.
 */
export function connectionActionOnVisible(state: HubConnectionState): 'none' | 'rejoin' | 'restart' {
	switch (state) {
		case HubConnectionState.Disconnected:
			return 'rejoin';
		case HubConnectionState.Reconnecting:
			return 'restart';
		default:
			return 'none';
	}
}
