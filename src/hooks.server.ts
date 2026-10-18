import type { Handle } from '@sveltejs/kit';
import { dev } from '$app/environment';
import {
	BASE_SECURITY_HEADERS,
	contentSecurityPolicy,
	cspHeaderName,
	inlineScriptHashes
} from '$lib/server/security-headers';

const CANONICAL_HOST = 'www.quizlas.se';
const APEX_HOST = 'quizlas.se';

/**
 * Private, per-user or utility pages that must never appear in search results. They get an
 * `X-Robots-Tag: noindex` header instead of a robots.txt Disallow: a disallowed URL can still be
 * indexed (without content) from external links, because crawlers never see the noindex.
 */
const NOINDEX_PREFIXES = [
	'/dashboard',
	'/quizzes',
	'/credits',
	'/settings',
	'/favorites',
	'/admin',
	'/play',
	'/host',
	'/join',
	'/remote',
	'/tv',
	'/resultat',
	'/login',
	'/register',
	'/forgot-password',
	'/reset-password',
	'/verify-email',
	'/check-email',
	'/og',
	'/avregistrera'
];

function isNoindexPath(pathname: string): boolean {
	return NOINDEX_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Host the visitor actually requested; behind nginx the Host header is passed through. */
function requestedHost(request: Request): string | null {
	const forwarded = request.headers.get('x-forwarded-host');
	const host = forwarded?.split(',')[0].trim() || request.headers.get('host');
	return host ? host.toLowerCase().replace(/:\d+$/, '') : null;
}

export const handle: Handle = async ({ event, resolve }) => {
	// One canonical host: quizlas.se → www.quizlas.se (permanent, keeps path and query).
	if (requestedHost(event.request) === APEX_HOST) {
		return new Response(null, {
			status: 301,
			headers: { location: `https://${CANONICAL_HOST}${event.url.pathname}${event.url.search}` }
		});
	}

	const response = await resolve(event);

	// Ensures HTML responses advertise UTF-8 in the Content-Type response header. SEO checkers
	// flag a missing charset here as an error, even though we have `<meta charset="utf-8">` in
	// the HTML. Some reverse-proxy / adapter combinations strip the charset suffix from the
	// default SvelteKit response, so we re-assert it for any text/html response that doesn't
	// already specify one.
	const contentType = response.headers.get('content-type');
	if (contentType && contentType.startsWith('text/html') && !/charset=/i.test(contentType)) {
		response.headers.set('content-type', `${contentType}; charset=utf-8`);
	}

	if (isNoindexPath(event.url.pathname)) {
		response.headers.set('x-robots-tag', 'noindex');
	}

	for (const [name, value] of Object.entries(BASE_SECURITY_HEADERS)) {
		if (!response.headers.has(name)) response.headers.set(name, value);
	}

	// CSP for HTML documents, with the inline scripts actually in this page allowed by hash. In dev
	// it is report-only, because Vite's client injects inline scripts and a websocket of its own.
	if (contentType?.startsWith('text/html') && response.body) {
		const html = await response.text();
		const headers = new Headers(response.headers);
		headers.delete('content-length');
		headers.set(dev ? 'content-security-policy-report-only' : cspHeaderName(), contentSecurityPolicy(await inlineScriptHashes(html)));
		return new Response(html, { status: response.status, statusText: response.statusText, headers });
	}

	return response;
};
