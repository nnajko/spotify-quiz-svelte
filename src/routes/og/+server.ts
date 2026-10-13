import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { read } from '$app/server';
import interRegularUrl from '$lib/server/fonts/inter-regular.woff?url';
import interBoldUrl from '$lib/server/fonts/inter-bold.woff?url';
import type { RequestHandler } from './$types';

const SITE_NAME = 'Quizlas';

// Brand colors
const PRIMARY_COLOR = '#1DB954'; // Spotify green
const BG_COLOR = '#121212';
const TEXT_COLOR = '#FFFFFF';

// Inter is bundled with the build (Vite emits these as build assets). We resolve the
// bytes once per process via SvelteKit's `read()` helper and cache the ArrayBuffers in
// module scope — no per-request network call, and no Google Fonts dependency.
let cachedFonts: Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> | null = null;
function loadFonts() {
	if (!cachedFonts) {
		cachedFonts = Promise.all([
			read(interRegularUrl).arrayBuffer(),
			read(interBoldUrl).arrayBuffer()
		]).then(([regular, bold]) => ({ regular, bold }));
		// Don't cache a rejected promise — let the next request retry.
		cachedFonts.catch(() => {
			cachedFonts = null;
		});
	}
	return cachedFonts;
}

// satori fetches <img src> server-side, so only allow https images from known hosts (quiz covers
// come from Unsplash). Anything else would let callers make this server request arbitrary URLs.
const ALLOWED_IMAGE_HOSTS = new Set(['images.unsplash.com', 'plus.unsplash.com', 'i.scdn.co']);

function safeImageUrl(value: string | null): string | null {
	if (!value) return null;
	try {
		const parsed = new URL(value);
		return parsed.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(parsed.hostname) ? parsed.href : null;
	} catch {
		return null;
	}
}

function truncate(value: string, max: number): string {
	return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export const GET: RequestHandler = async ({ url }) => {
	const title = truncate(url.searchParams.get('title') || SITE_NAME, 120);
	const description = truncate(
		url.searchParams.get('description') || 'Create music trivia from your Spotify playlists',
		300
	);
	const type = url.searchParams.get('type') || 'default'; // 'default' | 'quiz' | 'profile' | 'daily'
	const image = safeImageUrl(url.searchParams.get('image')); // Optional cover image URL
	// Daily challenge: a row of result squares. Only B/A/T/N/_ marks, max 5, else a decorative row.
	const marksParam = url.searchParams.get('marks') ?? '';
	const dailyMarks = /^[BATN_]{5}$/.test(marksParam) ? marksParam : 'BBABN';
	const squareColor: Record<string, string> = {
		B: PRIMARY_COLOR,
		A: '#F5C518',
		T: '#F5C518',
		N: '#E5484D',
		_: '#3A3A3A'
	};

	const fonts = await loadFonts();
	const fontData = fonts.regular;
	const fontBoldData = fonts.bold;

	const svg = await satori(
		{
			type: 'div',
			props: {
				style: {
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'center',
					width: '100%',
					height: '100%',
					backgroundColor: BG_COLOR,
					padding: '60px',
					fontFamily: 'Inter',
					position: 'relative'
				},
				children: [
					// Background cover image overlay (when available)
					...(image
						? [
								{
									type: 'img',
									props: {
										src: image,
										style: {
											position: 'absolute',
											top: 0,
											left: 0,
											width: '100%',
											height: '100%',
											objectFit: 'cover',
											opacity: 0.3
										}
									}
								},
								{
									type: 'div',
									props: {
										style: {
											position: 'absolute',
											top: 0,
											left: 0,
											width: '100%',
											height: '100%',
											background:
												'linear-gradient(180deg, rgba(18,18,18,0.4) 0%, rgba(18,18,18,0.8) 60%, rgba(18,18,18,1) 100%)'
										}
									}
								}
							]
						: []),
					// Logo/Brand area
					{
						type: 'div',
						props: {
							style: {
								display: 'flex',
								alignItems: 'center',
								gap: '16px',
								marginBottom: '40px'
							},
							children: [
								// Music note icon (simplified)
								{
									type: 'div',
									props: {
										style: {
											width: '60px',
											height: '60px',
											borderRadius: '12px',
											backgroundColor: PRIMARY_COLOR,
											display: 'flex',
											alignItems: 'center',
											justifyContent: 'center'
										},
										children: [
											// Lucide "music" icon as SVG: the bundled Inter font has no ♪ glyph
											{
												type: 'svg',
												props: {
													width: 34,
													height: 34,
													viewBox: '0 0 24 24',
													fill: 'none',
													stroke: BG_COLOR,
													strokeWidth: 2.25,
													strokeLinecap: 'round',
													strokeLinejoin: 'round',
													children: [
														{ type: 'path', props: { d: 'M9 18V5l12-2v13' } },
														{ type: 'circle', props: { cx: 6, cy: 18, r: 3 } },
														{ type: 'circle', props: { cx: 18, cy: 16, r: 3 } }
													]
												}
											}
										]
									}
								},
								{
									type: 'span',
									props: {
										style: {
											fontSize: '36px',
											fontWeight: 700,
											color: TEXT_COLOR
										},
										children: SITE_NAME
									}
								}
							]
						}
					},
					// Title
					{
						type: 'h1',
						props: {
							style: {
								fontSize: type === 'quiz' ? '56px' : '48px',
								fontWeight: 700,
								color: TEXT_COLOR,
								textAlign: 'center',
								margin: '0 0 20px 0',
								maxWidth: '900px',
								lineHeight: 1.2,
								overflow: 'hidden',
								textOverflow: 'ellipsis'
							},
							children: title.length > 60 ? title.slice(0, 60) + '...' : title
						}
					},
					// Description
					{
						type: 'p',
						props: {
							style: {
								fontSize: '24px',
								color: '#B3B3B3',
								textAlign: 'center',
								margin: 0,
								maxWidth: '800px',
								lineHeight: 1.4
							},
							children: description.length > 120 ? description.slice(0, 120) + '...' : description
						}
					},
					// Daily challenge squares
					...(type === 'daily'
						? [
								{
									type: 'div',
									props: {
										style: { display: 'flex', gap: '16px', marginTop: '36px' },
										children: [...dailyMarks].map((mark) => ({
											type: 'div',
											props: {
												style: {
													width: '72px',
													height: '72px',
													borderRadius: '12px',
													backgroundColor: squareColor[mark]
												}
											}
										}))
									}
								}
							]
						: []),
					// Bottom accent bar
					{
						type: 'div',
						props: {
							style: {
								position: 'absolute',
								bottom: 0,
								left: 0,
								right: 0,
								height: '8px',
								backgroundColor: PRIMARY_COLOR
							}
						}
					}
				]
			}
		},
		{
			width: 1200,
			height: 630,
			fonts: [
				{
					name: 'Inter',
					data: fontData,
					weight: 400,
					style: 'normal'
				},
				{
					name: 'Inter',
					data: fontBoldData,
					weight: 700,
					style: 'normal'
				}
			]
		}
	);

	// Convert SVG to PNG using resvg
	const resvg = new Resvg(svg, {
		fitTo: {
			mode: 'width',
			value: 1200
		}
	});
	const pngData = resvg.render();
	const pngBuffer = pngData.asPng();

	return new Response(new Uint8Array(pngBuffer), {
		headers: {
			'Content-Type': 'image/png',
			'Cache-Control': 'public, max-age=86400, s-maxage=604800' // Cache for 1 day, CDN for 1 week
		}
	});
};
