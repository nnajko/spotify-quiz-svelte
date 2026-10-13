import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { PublicProfile } from '$lib/types/api';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';

export const load: PageServerLoad = async ({ params, fetch, setHeaders }) => {
	let response: Response;
	try {
		response = await fetch(`${API_URL}/api/users/${encodeURIComponent(params.username)}/profile`);
	} catch {
		// API unreachable during SSR: render the page and let the client retry.
		setHeaders({ 'cache-control': 'private, no-store' });
		return { profile: null as PublicProfile | null, username: params.username };
	}

	if (response.status === 404 || response.status === 400) {
		error(404, 'Profile not found');
	}
	if (!response.ok) {
		setHeaders({ 'cache-control': 'private, no-store' });
		return { profile: null as PublicProfile | null, username: params.username };
	}

	const profile: PublicProfile = await response.json();
	setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' });
	return { profile, username: params.username };
};
