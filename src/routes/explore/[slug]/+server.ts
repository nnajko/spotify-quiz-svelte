import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Themed collection pages (/explore/{slug}) were removed; send old links and indexed URLs to /explore. */
export const GET: RequestHandler = () => {
	redirect(301, '/explore');
};
