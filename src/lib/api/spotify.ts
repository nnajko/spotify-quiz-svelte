import { env } from '$env/dynamic/public';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_URL = 'https://api.spotify.com/v1';
const REDIRECT_URI = typeof window !== 'undefined' 
	? `${window.location.origin}/spotify/callback`
	: '';

const SCOPES = [
	'playlist-read-private',
	'playlist-read-collaborative',
	'user-library-read',
	'streaming',
	'user-read-playback-state',
	'user-modify-playback-state',
	'user-read-email',
	'user-read-private'
].join(' ');

// Token storage key
const TOKEN_STORAGE_KEY = 'spotify_token_data';

// Buffer time before expiration to trigger refresh (5 minutes in ms)
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

// Token data structure
interface SpotifyTokenData {
	accessToken: string;
	refreshToken: string;
	expiresAt: number; // Unix timestamp in ms
}

// In-memory cache
let cachedTokenData: SpotifyTokenData | null = null;
let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

// ============================================================================
// Token Storage (localStorage for persistence)
// ============================================================================

function saveTokenData(data: SpotifyTokenData): void {
	cachedTokenData = data;
	if (typeof window !== 'undefined') {
		localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(data));
	}
}

function loadTokenData(): SpotifyTokenData | null {
	if (cachedTokenData) return cachedTokenData;
	
	if (typeof window !== 'undefined') {
		// First check localStorage (new system)
		const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
		if (stored) {
			try {
				cachedTokenData = JSON.parse(stored);
				return cachedTokenData;
			} catch {
				localStorage.removeItem(TOKEN_STORAGE_KEY);
			}
		}
		
		// Migration: Check for old sessionStorage token (legacy support)
		const oldToken = sessionStorage.getItem('spotify_access_token');
		if (oldToken) {
			// Can't migrate fully since we don't have refresh token
			// Just clear the old token - user will need to reconnect
			sessionStorage.removeItem('spotify_access_token');
		}
	}
	
	return null;
}

function clearTokenData(): void {
	cachedTokenData = null;
	if (typeof window !== 'undefined') {
		localStorage.removeItem(TOKEN_STORAGE_KEY);
		// Also clear legacy sessionStorage just in case
		sessionStorage.removeItem('spotify_access_token');
	}
}

// ============================================================================
// Token Refresh Logic
// ============================================================================

async function refreshAccessToken(refreshToken: string): Promise<SpotifyTokenData | null> {
	try {
		const response = await fetch(SPOTIFY_TOKEN_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({
				client_id: env.PUBLIC_SPOTIFY_CLIENT_ID || '',
				grant_type: 'refresh_token',
				refresh_token: refreshToken
			})
		});

		if (!response.ok) {
			console.error('Token refresh failed:', response.status);
			return null;
		}

		const data = await response.json();
		
		const tokenData: SpotifyTokenData = {
			accessToken: data.access_token,
			// Spotify may return a new refresh token, or we keep the old one
			refreshToken: data.refresh_token || refreshToken,
			expiresAt: Date.now() + (data.expires_in * 1000)
		};

		saveTokenData(tokenData);
		return tokenData;
	} catch (error) {
		console.error('Token refresh error:', error);
		return null;
	}
}

// ============================================================================
// Public Token API
// ============================================================================

/**
 * Get a valid access token, refreshing if necessary.
 * This is the main function to use when making API calls.
 * Returns null if not connected or refresh fails.
 */
export async function getValidAccessToken(): Promise<string | null> {
	const tokenData = loadTokenData();
	if (!tokenData) return null;

	const now = Date.now();
	
	// Token is still valid (with buffer)
	if (tokenData.expiresAt > now + REFRESH_BUFFER_MS) {
		return tokenData.accessToken;
	}

	// Token is expired or about to expire - need to refresh
	// Use a single refresh promise to avoid multiple concurrent refreshes
	if (isRefreshing && refreshPromise) {
		return refreshPromise;
	}

	isRefreshing = true;
	refreshPromise = (async () => {
		try {
			const newTokenData = await refreshAccessToken(tokenData.refreshToken);
			if (newTokenData) {
				return newTokenData.accessToken;
			} else {
				// Refresh failed - clear tokens, user needs to reconnect
				clearTokenData();
				return null;
			}
		} finally {
			isRefreshing = false;
			refreshPromise = null;
		}
	})();

	return refreshPromise;
}

/**
 * Get the current access token without refreshing.
 * Use getValidAccessToken() instead for API calls.
 * This is mainly for backward compatibility and quick checks.
 */
export function getSpotifyToken(): string | null {
	const tokenData = loadTokenData();
	return tokenData?.accessToken ?? null;
}

/**
 * Check if user has a Spotify connection (may need refresh).
 * Returns true if we have token data (even if expired, we can try to refresh).
 */
export function isSpotifyConnected(): boolean {
	const tokenData = loadTokenData();
	return tokenData !== null;
}

/**
 * Check if the current token is valid without refreshing.
 * Useful for UI state checks.
 */
export function isTokenValid(): boolean {
	const tokenData = loadTokenData();
	if (!tokenData) return false;
	return tokenData.expiresAt > Date.now() + REFRESH_BUFFER_MS;
}

/**
 * Legacy function for backward compatibility.
 * Prefer using saveTokenData directly via handleSpotifyCallback.
 */
export function setSpotifyToken(token: string | null): void {
	if (token === null) {
		clearTokenData();
	}
	// Note: This function can't fully set token data since it doesn't have refresh token
	// It's kept for backward compatibility but shouldn't be used for new code
}

// ============================================================================
// OAuth Flow
// ============================================================================

// Generate code verifier and challenge for PKCE
function generateCodeVerifier(): string {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return base64UrlEncode(array);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
	const encoder = new TextEncoder();
	const data = encoder.encode(verifier);
	const digest = await crypto.subtle.digest('SHA-256', data);
	return base64UrlEncode(new Uint8Array(digest));
}

function base64UrlEncode(buffer: Uint8Array): string {
	const base64 = btoa(String.fromCharCode(...buffer));
	return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Start OAuth flow
export async function initiateSpotifyAuth(): Promise<void> {
	const codeVerifier = generateCodeVerifier();
	const codeChallenge = await generateCodeChallenge(codeVerifier);
	
	// Store verifier for callback
	sessionStorage.setItem('spotify_code_verifier', codeVerifier);
	
	const params = new URLSearchParams({
		client_id: env.PUBLIC_SPOTIFY_CLIENT_ID || '',
		response_type: 'code',
		redirect_uri: REDIRECT_URI,
		scope: SCOPES,
		code_challenge_method: 'S256',
		code_challenge: codeChallenge
	});
	
	window.location.href = `${SPOTIFY_AUTH_URL}?${params.toString()}`;
}

// Exchange code for token (callback handler)
export async function handleSpotifyCallback(code: string): Promise<boolean> {
	const codeVerifier = sessionStorage.getItem('spotify_code_verifier');
	if (!codeVerifier) {
		console.error('No code verifier found');
		return false;
	}
	
	try {
		const response = await fetch(SPOTIFY_TOKEN_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({
				client_id: env.PUBLIC_SPOTIFY_CLIENT_ID || '',
				grant_type: 'authorization_code',
				code,
				redirect_uri: REDIRECT_URI,
				code_verifier: codeVerifier
			})
		});
		
		if (!response.ok) {
			console.error('Token exchange failed:', response.status);
			return false;
		}
		
		const data = await response.json();
		
		// Save full token data including refresh token
		const tokenData: SpotifyTokenData = {
			accessToken: data.access_token,
			refreshToken: data.refresh_token,
			expiresAt: Date.now() + (data.expires_in * 1000)
		};
		
		saveTokenData(tokenData);
		sessionStorage.removeItem('spotify_code_verifier');
		
		return true;
	} catch (error) {
		console.error('Spotify auth error:', error);
		return false;
	}
}

export function disconnectSpotify(): void {
	clearTokenData();
}

// ============================================================================
// Spotify API Calls
// ============================================================================

export interface SpotifyPlaylist {
	id: string;
	name: string;
	description: string;
	images: { url: string }[];
	tracks: { total: number };
	owner: { display_name: string };
}

export interface SpotifyTrack {
	id: string;
	name: string;
	artists: { id: string; name: string }[];
	album: { id: string; name: string; images: { url: string }[]; release_date: string };
	duration_ms: number;
}

export interface SpotifyPlaylistTrack {
	track: SpotifyTrack | null;
}

async function spotifyFetch<T>(endpoint: string): Promise<T | null> {
	// Use getValidAccessToken to ensure we have a fresh token
	const token = await getValidAccessToken();
	if (!token) return null;
	
	try {
		const response = await fetch(`${SPOTIFY_API_URL}${endpoint}`, {
			headers: {
				'Authorization': `Bearer ${token}`
			}
		});
		
		if (!response.ok) {
			if (response.status === 401) {
				// Token is invalid even after refresh attempt - clear and return null
				clearTokenData();
			}
			return null;
		}
		
		return response.json();
	} catch {
		return null;
	}
}

export async function getUserPlaylists(): Promise<SpotifyPlaylist[]> {
	const result = await spotifyFetch<{ items: SpotifyPlaylist[] }>('/me/playlists?limit=50');
	return result?.items ?? [];
}

export async function getPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
	const tracks: SpotifyTrack[] = [];
	const seenIds = new Set<string>();
	let offset = 0;
	const limit = 100;
	
	while (true) {
		const result = await spotifyFetch<{ items: SpotifyPlaylistTrack[]; next: string | null }>(
			`/playlists/${playlistId}/tracks?limit=${limit}&offset=${offset}`
		);
		
		if (!result) break;
		
		const validTracks = result.items
			.filter((item): item is { track: SpotifyTrack } => item.track !== null && !!item.track.id)
			.map((item) => item.track);
		
		// Deduplicate by track ID (same song can appear multiple times in a playlist)
		for (const track of validTracks) {
			if (!seenIds.has(track.id)) {
				seenIds.add(track.id);
				tracks.push(track);
			}
		}
		
		if (!result.next) break;
		offset += limit;
	}
	
	return tracks;
}

// ============================================================================
// Spotify Player/Device API
// ============================================================================

export interface SpotifyDevice {
	id: string | null;
	is_active: boolean;
	is_private_session: boolean;
	is_restricted: boolean;
	name: string;
	type: string;
	volume_percent: number | null;
	supports_volume: boolean;
}

export interface PlaybackState {
	is_playing: boolean;
	device: SpotifyDevice | null;
	progress_ms: number | null;
	item: {
		id: string;
		name: string;
		artists: { name: string }[];
		album: { name: string; images: { url: string }[] };
		duration_ms: number;
	} | null;
}

/**
 * Get the user's available Spotify Connect devices.
 */
export async function getAvailableDevices(): Promise<{ success: true; data: SpotifyDevice[] } | { success: false; error: string }> {
	const token = await getValidAccessToken();
	if (!token) {
		return { success: false, error: 'No valid token available' };
	}

	try {
		const response = await fetch(`${SPOTIFY_API_URL}/me/player/devices`, {
			headers: {
				'Authorization': `Bearer ${token}`
			}
		});

		if (!response.ok) {
			if (response.status === 401) {
				clearTokenData();
				return { success: false, error: 'Authentication expired. Please reconnect.' };
			}
			return { success: false, error: `Failed to fetch devices: ${response.status}` };
		}

		const data = await response.json();
		return { success: true, data: data.devices ?? [] };
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : 'Failed to fetch devices' };
	}
}

/**
 * Pause playback on the active device or a specific device.
 */
export async function pausePlayback(deviceId?: string): Promise<{ success: true } | { success: false; error: string }> {
	const token = await getValidAccessToken();
	if (!token) {
		return { success: false, error: 'No valid token available' };
	}

	try {
		const url = deviceId
			? `${SPOTIFY_API_URL}/me/player/pause?device_id=${deviceId}`
			: `${SPOTIFY_API_URL}/me/player/pause`;

		const response = await fetch(url, {
			method: 'PUT',
			headers: {
				'Authorization': `Bearer ${token}`
			}
		});

		if (response.status === 204 || response.ok) {
			return { success: true };
		}

		if (response.status === 401) {
			clearTokenData();
			return { success: false, error: 'Authentication expired. Please reconnect.' };
		}

		if (response.status === 403) {
			return { success: false, error: 'Player command failed. No active device?' };
		}

		return { success: false, error: `Pause failed: ${response.status}` };
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : 'Failed to pause playback' };
	}
}

/**
 * Resume playback on the active device or a specific device.
 */
export async function resumePlayback(deviceId?: string): Promise<{ success: true } | { success: false; error: string }> {
	const token = await getValidAccessToken();
	if (!token) {
		return { success: false, error: 'No valid token available' };
	}

	try {
		const url = deviceId
			? `${SPOTIFY_API_URL}/me/player/play?device_id=${deviceId}`
			: `${SPOTIFY_API_URL}/me/player/play`;

		const response = await fetch(url, {
			method: 'PUT',
			headers: {
				'Authorization': `Bearer ${token}`
			}
		});

		if (response.status === 204 || response.ok) {
			return { success: true };
		}

		if (response.status === 401) {
			clearTokenData();
			return { success: false, error: 'Authentication expired. Please reconnect.' };
		}

		if (response.status === 403) {
			return { success: false, error: 'Player command failed. No active device?' };
		}

		return { success: false, error: `Resume failed: ${response.status}` };
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : 'Failed to resume playback' };
	}
}

/**
 * Get current playback state from Spotify.
 * Returns null data if nothing is currently playing.
 */
export async function getPlaybackState(): Promise<{ success: true; data: PlaybackState | null } | { success: false; error: string }> {
	const token = await getValidAccessToken();
	if (!token) {
		return { success: false, error: 'No valid token available' };
	}

	try {
		const response = await fetch(`${SPOTIFY_API_URL}/me/player`, {
			headers: {
				'Authorization': `Bearer ${token}`
			}
		});

		if (response.status === 204) {
			// No active playback
			return { success: true, data: null };
		}

		if (!response.ok) {
			if (response.status === 401) {
				clearTokenData();
				return { success: false, error: 'Authentication expired. Please reconnect.' };
			}
			return { success: false, error: `Failed to get playback state: ${response.status}` };
		}

		const data = await response.json();
		return { success: true, data };
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : 'Failed to get playback state' };
	}
}

/**
 * Transfer playback to a specific device.
 * @param deviceId The device ID to transfer playback to
 * @param play If true, ensure playback starts on new device. If false/undefined, keep current playback state.
 */
export async function transferPlayback(deviceId: string, play?: boolean): Promise<{ success: true } | { success: false; error: string }> {
	const token = await getValidAccessToken();
	if (!token) {
		return { success: false, error: 'No valid token available' };
	}

	try {
		const response = await fetch(`${SPOTIFY_API_URL}/me/player`, {
			method: 'PUT',
			headers: {
				'Authorization': `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				device_ids: [deviceId],
				play: play ?? false
			})
		});

		// 204 No Content is success
		if (response.status === 204 || response.ok) {
			return { success: true };
		}

		if (response.status === 401) {
			clearTokenData();
			return { success: false, error: 'Authentication expired. Please reconnect.' };
		}

		const errorData = await response.json().catch(() => ({}));
		return { success: false, error: errorData.error?.message || `Transfer failed: ${response.status}` };
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : 'Failed to transfer playback' };
	}
}
