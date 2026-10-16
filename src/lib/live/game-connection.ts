import { env } from '$env/dynamic/public';
import {
	type HubConnection,
	HubConnectionBuilder,
	HubConnectionState,
	LogLevel
} from '@microsoft/signalr';

const BASE_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

/** Join codes use this alphabet (no 0/O, 1/I/L) - keep in sync with the backend store. */
export const JOIN_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

export function normalizeJoinCode(value: string): string {
	return value.replace(/\s+/g, '').toUpperCase().slice(0, 6);
}

/**
 * Creates a SignalR connection to the live game hub with automatic reconnect.
 * Callers must re-identify (HostConnect / Rejoin) in onreconnected, because a reconnect gets a
 * new server-side connection.
 */
export function createGameConnection(): HubConnection {
	return new HubConnectionBuilder()
		.withUrl(`${BASE_URL}/hubs/game`)
		.withAutomaticReconnect([0, 1000, 2000, 5000, 10000, 15000, 30000])
		.configureLogging(LogLevel.Warning)
		.build();
}

export async function ensureStarted(connection: HubConnection): Promise<void> {
	if (connection.state === HubConnectionState.Disconnected) {
		await connection.start();
	}
}

/**
 * Hub errors arrive as "An unexpected error occurred invoking 'X' on the server. HubException: LiveGame.NotFound".
 * Returns the ApplicationError code (e.g. "LiveGame.NotFound", "Remote.TokenUsed", "Tv.CodeExpired") or "LiveGame.ConnectionFailed".
 */
export function hubErrorCode(error: unknown): string {
	const message = error instanceof Error ? error.message : String(error);
	return message.match(/\b(?:LiveGame|Remote|Tv)\.[A-Za-z]+/)?.[0] ?? 'LiveGame.ConnectionFailed';
}

/** i18n key for a hub error code: live.errors.*, remote.errors.* (remote control) or tv.errors.* (TV pairing). */
export function hubErrorKey(error: unknown): string {
	const [namespace, name] = hubErrorCode(error).split('.');
	const prefix = namespace === 'Remote' ? 'remote.errors' : namespace === 'Tv' ? 'tv.errors' : 'live.errors';
	return `${prefix}.${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}
