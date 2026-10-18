import { env } from '$env/dynamic/public';

/**
 * Anonymous reports of preview clips that wouldn't play, for the admin overview "Låtar som inte
 * spelas". Only real playback failures are reported (network, decode, unsupported source) –
 * never the browser's autoplay policy (NotAllowedError), which says nothing about the clip.
 * Fire-and-forget, at most once per clip and hour per browser, and no personal data: just the
 * song (or the clip's address without its query string), the error type and the kind of page.
 */

export type ClipErrorType = 'network' | 'decode' | 'unsupported' | 'aborted' | 'stalled' | 'unknown';
type ClipSource = 'host' | 'tv' | 'solo' | 'daily' | 'quick' | 'party' | 'other';

const DEDUPE_MS = 60 * 60 * 1000;
const STORAGE_KEY = 'quizlas_clip_reports';

/** Maps an audio element's MediaError (or a play() rejection) to a report type. */
export function clipErrorType(error: MediaError | DOMException | unknown): ClipErrorType {
	if (typeof MediaError !== 'undefined' && error instanceof MediaError) {
		switch (error.code) {
			case MediaError.MEDIA_ERR_ABORTED:
				return 'aborted';
			case MediaError.MEDIA_ERR_NETWORK:
				return 'network';
			case MediaError.MEDIA_ERR_DECODE:
				return 'decode';
			case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
				return 'unsupported';
		}
	}
	if (error instanceof DOMException && error.name === 'NotSupportedError') return 'unsupported';
	return 'unknown';
}

function sourceFromPath(pathname: string): ClipSource {
	if (pathname.startsWith('/tv')) return 'tv';
	if (pathname.startsWith('/host')) return 'host';
	if (/^\/play\/[^/]+\/party/.test(pathname)) return 'party';
	if (pathname.startsWith('/play')) return 'solo';
	if (pathname.startsWith('/daily')) return 'daily';
	if (pathname.startsWith('/quick-play')) return 'quick';
	return 'other';
}

/** The clip's address without query string or fragment (signed links carry tokens there). */
function stripQuery(url: string): string | null {
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
		return `${parsed.origin}${parsed.pathname}`;
	} catch {
		return null;
	}
}

function alreadyReported(key: string): boolean {
	try {
		const now = Date.now();
		const seen = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, number>;
		for (const [k, at] of Object.entries(seen)) if (now - at > DEDUPE_MS) delete seen[k];
		const hit = key in seen;
		if (!hit) seen[key] = now;
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
		return hit;
	} catch {
		return false;
	}
}

/**
 * Reports that a clip failed to play. Call it from the place that gives up on the clip, not on
 * NotAllowedError. `songId` is optional: without it the server finds the song by the address.
 */
export function reportClipFailure(
	previewUrl: string | null | undefined,
	errorType: ClipErrorType,
	songId?: string | null
): void {
	// An aborted load (src changed, page left) says nothing about the clip itself
	if (typeof window === 'undefined' || !previewUrl || errorType === 'aborted') return;
	const address = stripQuery(previewUrl);
	if (!address || alreadyReported(songId ?? address)) return;

	const base = env.PUBLIC_API_URL || 'http://localhost:8080';
	const path = songId ? `/api/songs/${encodeURIComponent(songId)}/playback-failures` : '/api/songs/playback-failures';
	const body = JSON.stringify({ previewUrl: address, errorType, source: sourceFromPath(window.location.pathname) });

	try {
		void fetch(`${base}${path}`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body,
			keepalive: true
		}).catch(() => {
			// Best effort: a lost report doesn't matter
		});
	} catch {
		// Ignore: reporting must never break playback
	}
}
