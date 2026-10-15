/**
 * Responsive attributes for quiz cover images. Covers come from Unsplash (imgix), which resizes
 * and re-encodes on the fly: we ask for a few widths, quality 70 and WebP/AVIF where the browser
 * supports it (auto=format; an explicit fm would win over it, so it's dropped). Other hosts are
 * returned unchanged.
 */
export interface CoverImageAttributes {
	src: string;
	srcset?: string;
	sizes?: string;
}

const UNSPLASH_HOSTS = new Set(['images.unsplash.com', 'plus.unsplash.com']);

function withWidth(url: URL, width: number): string {
	const copy = new URL(url);
	copy.searchParams.delete('fm');
	copy.searchParams.set('auto', 'format');
	copy.searchParams.set('q', '70');
	copy.searchParams.set('w', String(width));
	return copy.href;
}

export function coverImage(src: string, widths: number[], sizes: string): CoverImageAttributes {
	let url: URL;
	try {
		url = new URL(src);
	} catch {
		return { src };
	}
	if (!UNSPLASH_HOSTS.has(url.hostname) || widths.length === 0) return { src };

	const sorted = [...widths].sort((a, b) => a - b);
	return {
		src: withWidth(url, sorted[Math.min(1, sorted.length - 1)]),
		srcset: sorted.map((w) => `${withWidth(url, w)} ${w}w`).join(', '),
		sizes
	};
}

/** Quiz cards in a 1–3 column grid. */
export const cardCover = (src: string) =>
	coverImage(src, [400, 600, 800], '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw');

/** The cover on the quiz page (max-w-2xl card). */
export const heroCover = (src: string) => coverImage(src, [480, 720, 1080, 1440], '(min-width: 672px) 672px, 100vw');
