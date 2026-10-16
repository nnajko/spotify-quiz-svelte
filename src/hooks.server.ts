import type { Handle } from '@sveltejs/kit';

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
	'/og'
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

	return response;
};
