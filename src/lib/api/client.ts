import { env } from '$env/dynamic/public';
import type { ApiError, Result } from '$lib/types/api';
import { getLocale } from '$lib/i18n';

const BASE_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
	method?: RequestMethod;
	body?: unknown;
	headers?: Record<string, string>;
	requiresAuth?: boolean;
}

// Token management - will be set by the auth store
let accessToken: string | null = null;
let refreshTokenValue: string | null = null;
let onTokenRefresh: ((tokens: { accessToken: string; refreshToken: string }) => void) | null = null;
let onAuthError: (() => void) | null = null;

export function setTokens(access: string | null, refresh: string | null) {
	accessToken = access;
	refreshTokenValue = refresh;
}

export function setAuthCallbacks(
	onRefresh: (tokens: { accessToken: string; refreshToken: string }) => void,
	onError: () => void
) {
	onTokenRefresh = onRefresh;
	onAuthError = onError;
}

// Single in-flight refresh shared by all callers. The backend rotates refresh tokens, so two
// parallel refreshes would make the second one fail and log the user out.
let refreshPromise: Promise<boolean> | null = null;

function refreshAccessToken(): Promise<boolean> {
	refreshPromise ??= doRefreshAccessToken().finally(() => {
		refreshPromise = null;
	});
	return refreshPromise;
}

/** Refreshes the session using the stored refresh token. Returns false if it is no longer valid. */
export function refreshSession(): Promise<boolean> {
	return refreshAccessToken();
}

async function doRefreshAccessToken(): Promise<boolean> {
	if (!refreshTokenValue) return false;

	try {
		// Sent in the body rather than the URL so the token doesn't end up in access logs
		const response = await fetch(`${BASE_URL}/api/users/refresh-token`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ refreshToken: refreshTokenValue })
		});

		if (!response.ok) return false;

		const data = await response.json();
		accessToken = data.accessToken;
		refreshTokenValue = data.refreshToken;

		if (onTokenRefresh) {
			onTokenRefresh({ accessToken: data.accessToken, refreshToken: data.refreshToken });
		}

		return true;
	} catch {
		return false;
	}
}

export async function apiRequest<T>(
	endpoint: string,
	options: RequestOptions = {}
): Promise<Result<T>> {
	const { method = 'GET', body, headers = {}, requiresAuth = true } = options;

	const requestHeaders: Record<string, string> = {
		'Content-Type': 'application/json',
		'Accept-Language': getLocale(),
		...headers
	};

	if (requiresAuth && accessToken) {
		requestHeaders['Authorization'] = `Bearer ${accessToken}`;
	}

	const config: RequestInit = {
		method,
		headers: requestHeaders
	};

	if (body && method !== 'GET') {
		config.body = JSON.stringify(body);
	}

	try {
		const tokenUsed = accessToken;
		let response = await fetch(`${BASE_URL}${endpoint}`, config);

		// Handle 401 - try to refresh token (unless another request already refreshed it meanwhile)
		if (response.status === 401 && requiresAuth && refreshTokenValue) {
			const refreshed =
				(accessToken !== null && accessToken !== tokenUsed) || (await refreshAccessToken());
			if (refreshed) {
				// Retry with new token
				requestHeaders['Authorization'] = `Bearer ${accessToken}`;
				config.headers = requestHeaders;
				response = await fetch(`${BASE_URL}${endpoint}`, config);
			} else {
				if (onAuthError) onAuthError();
				return {
					success: false,
					error: { code: 'Auth.Expired', message: 'Session expired. Please log in again.' }
				};
			}
		}

		// Handle 204 No Content
		if (response.status === 204) {
			return { success: true, data: undefined as T };
		}

		// Handle error responses
		if (!response.ok) {
			const errorData: ApiError = await response.json().catch(() => ({
				code: 'Unknown',
				message: `Request failed with status ${response.status}`
			}));
			return { success: false, error: errorData };
		}

		// Handle success with body
		const data: T = await response.json();
		return { success: true, data };
	} catch (error) {
		return {
			success: false,
			error: {
				code: 'Network',
				message: error instanceof Error ? error.message : 'Network error occurred'
			}
		};
	}
}

// Convenience methods
export const api = {
	get: <T>(endpoint: string, options?: Omit<RequestOptions, 'method'>) =>
		apiRequest<T>(endpoint, { ...options, method: 'GET' }),

	post: <T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
		apiRequest<T>(endpoint, { ...options, method: 'POST', body }),

	put: <T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
		apiRequest<T>(endpoint, { ...options, method: 'PUT', body }),

	patch: <T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
		apiRequest<T>(endpoint, { ...options, method: 'PATCH', body }),

	delete: <T>(endpoint: string, options?: Omit<RequestOptions, 'method'>) =>
		apiRequest<T>(endpoint, { ...options, method: 'DELETE' })
};
