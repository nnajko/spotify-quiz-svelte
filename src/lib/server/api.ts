import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { TtlLru } from './lru';

/**
 * Server-side access to the public API for SSR loads.
 *
 * - Uses API_INTERNAL_URL when set (e.g. http://api:8080 on the same host), so SSR calls don't
 *   leave the server and come back through Cloudflare; falls back to PUBLIC_API_URL.
 * - Every call has a timeout, so a slow API can't hold a page render hostage.
 * - Optional in-process caching for anonymous GETs that are identical for every visitor. Never
 *   use it for anything user-specific: these requests carry no auth and the cache is shared.
 */

export interface ApiResult<T> {
	ok: boolean;
	/** HTTP status, or 0 when the API couldn't be reached or timed out. */
	status: number;
	data: T | null;
}

const DEFAULT_TIMEOUT_MS = 2500;
/** Not-found answers are cached briefly so repeated crawler hits on dead links stay cheap. */
const NOT_FOUND_TTL_MS = 30_000;
/** Errors are cached very briefly: enough to avoid a stampede during an outage, short enough to recover. */
const ERROR_TTL_MS = 5_000;

const cache = new TtlLru<ApiResult<unknown>>(500);
const inFlight = new Map<string, Promise<ApiResult<unknown>>>();

export function apiBase(): string {
	return (privateEnv.API_INTERNAL_URL || publicEnv.PUBLIC_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
}

async function request<T>(path: string, timeoutMs: number): Promise<ApiResult<T>> {
	try {
		const response = await fetch(`${apiBase()}${path}`, {
			signal: AbortSignal.timeout(timeoutMs),
			headers: { accept: 'application/json' }
		});
		if (!response.ok) return { ok: false, status: response.status, data: null };
		if (response.status === 204) return { ok: true, status: 204, data: null };
		const text = await response.text();
		return { ok: true, status: response.status, data: text ? (JSON.parse(text) as T) : null };
	} catch {
		return { ok: false, status: 0, data: null };
	}
}

export interface ApiGetOptions {
	/** Cache successful responses for this long. Omit to skip the cache entirely. */
	cacheMs?: number;
	timeoutMs?: number;
}

/** GET `path` (starting with /api/…) from the API. Never throws. */
export async function apiGet<T>(path: string, options: ApiGetOptions = {}): Promise<ApiResult<T>> {
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	const cacheMs = options.cacheMs;
	if (!cacheMs) return request<T>(path, timeoutMs);

	const cached = cache.get(path);
	if (cached) return cached as ApiResult<T>;

	// Concurrent renders of the same page share one API call.
	const pending = inFlight.get(path);
	if (pending) return pending as Promise<ApiResult<T>>;

	const promise = request<T>(path, timeoutMs).then((result) => {
		const ttl = result.ok
			? cacheMs
			: result.status === 404 || result.status === 400
				? Math.min(cacheMs, NOT_FOUND_TTL_MS)
				: ERROR_TTL_MS;
		cache.set(path, result, ttl);
		return result;
	});
	inFlight.set(path, promise);
	try {
		return await promise;
	} finally {
		inFlight.delete(path);
	}
}

/** For tests. */
export function clearApiCache(): void {
	cache.clear();
}
