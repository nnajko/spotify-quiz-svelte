import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

/**
 * Security headers for every response rendered by SvelteKit (pages, endpoints, errors).
 *
 * The Content-Security-Policy allows inline scripts by hash, not with 'unsafe-inline': the HTML
 * is hashed after rendering, so SvelteKit's hydration script, the theme script from mode-watcher
 * and the banner script in app.html all keep working, and the hashes always match the HTML even
 * when Cloudflare caches the page (a per-request nonce would not survive the CDN cache).
 *
 * Set CSP_REPORT_ONLY=true to send the policy as Content-Security-Policy-Report-Only instead,
 * e.g. while trying out a new third-party integration in production.
 */

const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;

async function sha256(content: string): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content)));
	let binary = '';
	for (const byte of digest) binary += String.fromCharCode(byte);
	return `'sha256-${btoa(binary)}'`;
}

/** 'sha256-…' sources for every inline <script> in the document. */
export async function inlineScriptHashes(html: string): Promise<string[]> {
	const contents = new Set<string>();
	for (const match of html.matchAll(INLINE_SCRIPT)) contents.add(match[1]);
	return Promise.all([...contents].map(sha256));
}

/** The API origin plus its WebSocket form (SignalR), e.g. https://api.x + wss://api.x. */
function apiOrigins(): string[] {
	const raw = publicEnv.PUBLIC_API_URL || 'http://localhost:8080';
	try {
		const url = new URL(raw);
		const ws = `${url.protocol === 'https:' ? 'wss' : 'ws'}://${url.host}`;
		return [url.origin, ws];
	} catch {
		return [];
	}
}

const GOOGLE_SIGN_IN = 'https://accounts.google.com';
const GOOGLE_ANALYTICS = ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'];
const CLOUDFLARE_ANALYTICS = { script: 'https://static.cloudflareinsights.com', connect: 'https://cloudflareinsights.com' };

export function contentSecurityPolicy(scriptHashes: string[]): string {
	const directives: Record<string, string[]> = {
		'default-src': ["'self'"],
		'script-src': [
			"'self'",
			...scriptHashes,
			`${GOOGLE_SIGN_IN}/gsi/client`,
			'https://www.googletagmanager.com',
			CLOUDFLARE_ANALYTICS.script
		],
		// Svelte transitions and the components' style attributes need inline styles.
		'style-src': ["'self'", "'unsafe-inline'", `${GOOGLE_SIGN_IN}/gsi/style`],
		// Covers and avatars come from several CDNs (Unsplash, Spotify, Apple, Deezer); images can't run code.
		'img-src': ["'self'", 'data:', 'blob:', 'https:'],
		// Song previews (iTunes, Deezer, Spotify CDNs) and the silent clip that unlocks audio.
		'media-src': ["'self'", 'data:', 'blob:', 'https:'],
		'font-src': ["'self'", 'data:'],
		'connect-src': [
			"'self'",
			...apiOrigins(),
			`${GOOGLE_SIGN_IN}/gsi/`,
			...GOOGLE_ANALYTICS,
			CLOUDFLARE_ANALYTICS.connect
		],
		'frame-src': [GOOGLE_SIGN_IN],
		'manifest-src': ["'self'"],
		'worker-src': ["'self'", 'blob:'],
		'object-src': ["'none'"],
		'base-uri': ["'self'"],
		'form-action': ["'self'"],
		'frame-ancestors': ["'none'"]
	};
	return Object.entries(directives)
		.map(([name, sources]) => `${name} ${sources.join(' ')}`)
		.join('; ');
}

/** Headers that apply to every response, HTML or not. */
export const BASE_SECURITY_HEADERS: Record<string, string> = {
	'x-content-type-options': 'nosniff',
	// Full URLs (with tokens in /remote/…, /tv/pair/…, ?token=…) never leave the site.
	'referrer-policy': 'strict-origin-when-cross-origin',
	'x-frame-options': 'DENY',
	// Google sign-in opens a popup that must be able to message back.
	'cross-origin-opener-policy': 'same-origin-allow-popups',
	'permissions-policy':
		'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), ' +
		'magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=(), ' +
		'fullscreen=(self), autoplay=(self), screen-wake-lock=(self)'
};

export function cspHeaderName(): string {
	return privateEnv.CSP_REPORT_ONLY === 'true' ? 'content-security-policy-report-only' : 'content-security-policy';
}
