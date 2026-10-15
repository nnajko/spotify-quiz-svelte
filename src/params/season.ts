import type { ParamMatcher } from '@sveltejs/kit';
import { isSeasonSlug, type SeasonSlug } from '$lib/seasons';

/** Matches only the fixed season slugs, so /[season] never shadows other top-level routes. */
export const match = ((param: string): param is SeasonSlug => isSeasonSlug(param)) satisfies ParamMatcher;
