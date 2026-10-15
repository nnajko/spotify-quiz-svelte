import { goto } from '$app/navigation';
import { page } from '$app/state';

type Patch = Record<string, string | number | boolean | null | undefined>;

/**
 * Table state (page, search, sort, filters) kept in the URL query string, so a filtered view can
 * be linked to and the back button works. Values equal to the default are left out of the URL.
 */
export function createUrlQuery<const D extends Record<string, string>>(defaults: D) {
	function get(key: keyof D & string): string {
		return page.url.searchParams.get(key) ?? defaults[key] ?? '';
	}

	function getNumber(key: keyof D & string): number {
		const value = Number(get(key));
		return Number.isFinite(value) && value > 0 ? value : Number(defaults[key]);
	}

	/**
	 * Update the query. Changing anything except the page jumps back to page 1.
	 * `replace` avoids a history entry per keystroke while searching.
	 */
	function set(patch: Patch, options: { replace?: boolean } = {}) {
		const params = new URLSearchParams(page.url.searchParams);
		for (const [key, raw] of Object.entries(patch)) {
			const value = raw === null || raw === undefined ? '' : String(raw);
			if (value === '' || value === defaults[key]) params.delete(key);
			else params.set(key, value);
		}
		if (!('page' in patch)) params.delete('page');
		const query = params.toString();
		void goto(query ? `?${query}` : page.url.pathname, {
			replaceState: options.replace ?? false,
			keepFocus: true,
			noScroll: true
		});
	}

	return { get, getNumber, set };
}
