import { error } from '@sveltejs/kit';
import { apiGet } from '$lib/server/api';
import type { PageServerLoad } from './$types';
import type { PublicProfile } from '$lib/types/api';

const PROFILE_CACHE_MS = 60_000;

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const username = params.username.trim().toLowerCase();
	if (!/^[a-z0-9-]{1,30}$/.test(username)) {
		error(404, 'Profile not found');
	}

	const response = await apiGet<PublicProfile>(`/api/users/${encodeURIComponent(username)}/profile`, {
		cacheMs: PROFILE_CACHE_MS
	});

	if (response.status === 404 || response.status === 400) {
		error(404, 'Profile not found');
	}
	if (!response.ok || !response.data) {
		// API unreachable or failing during SSR: render the page and let the client retry.
		setHeaders({ 'cache-control': 'private, no-store' });
		return { profile: null as PublicProfile | null, username: params.username };
	}

	const profile = response.data;
	setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' });
	return { profile, username: params.username };
};
