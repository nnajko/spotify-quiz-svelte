import { apiGet } from '$lib/server/api';
import type { Banner } from '$lib/types/api';
import type { LayoutServerLoad } from './$types';

/** The banner is the same for everyone and changes rarely; the API caches it too. */
const BANNER_CACHE_MS = 60_000;

/**
 * The site banner is loaded here so it's part of the server-rendered HTML (no layout shift when
 * it appears after hydration). It doesn't depend on the URL, so client navigations don't refetch it.
 */
export const load: LayoutServerLoad = async () => {
	const { data: banner } = await apiGet<Banner | null>('/api/banners/active', {
		cacheMs: BANNER_CACHE_MS,
		timeoutMs: 1000
	});
	return { banner: banner?.id ? banner : null };
};
