import type { Handle } from '@sveltejs/kit';

/**
 * Ensures HTML responses advertise UTF-8 in the Content-Type response header. SEO checkers
 * flag a missing charset here as an error, even though we have `<meta charset="utf-8">` in
 * the HTML. Some reverse-proxy / adapter combinations strip the charset suffix from the
 * default SvelteKit response, so we re-assert it for any text/html response that doesn't
 * already specify one.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	const contentType = response.headers.get('content-type');
	if (contentType && contentType.startsWith('text/html') && !/charset=/i.test(contentType)) {
		response.headers.set('content-type', `${contentType}; charset=utf-8`);
	}
	return response;
};
