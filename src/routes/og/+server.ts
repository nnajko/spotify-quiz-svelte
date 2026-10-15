import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { read } from '$app/server';
import interRegularUrl from '$lib/server/fonts/inter-regular.woff?url';
import interBoldUrl from '$lib/server/fonts/inter-bold.woff?url';
import { apiGet } from '$lib/server/api';
import { TtlLru } from '$lib/server/lru';
import { parseGameResult, svOrdinal, type GameResult } from '$lib/utils/game-result';
import type { RequestHandler } from './$types';

/**
 * Rendered PNGs keyed by the normalized inputs (type, capped title/description, allow-listed
 * image, validated marks/result). Rendering with satori + resvg is the expensive part, so repeat
 * requests for the same card (crawlers, chat previews) are served from memory.
 */
const OG_CACHE_MS = 60 * 60_000;
const pngCache = new TtlLru<Uint8Array>(200);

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

/** Title of a published quiz, or null. Keeps the request short so a slow API can't stall previews. */
async function publishedQuizTitle(quizId: string): Promise<string | null> {
	const { data: quiz } = await apiGet<{ title?: string; publicationStatus?: string }>(
		`/api/quizzes/${quizId}/public`,
		{ cacheMs: 60_000 }
	);
	return quiz?.publicationStatus === 'Approved' && quiz.title ? quiz.title : null;
}

/** Quiz-night result card text, built only from validated numbers (never from caller text). */
function gameResultTitle(result: GameResult | null): string {
	if (!result) return 'Quizkväll på Quizlas';
	if (result.kind === 'h') return `Vi körde quizkväll med ${result.total} spelare`;
	const place = svOrdinal(result.place ?? 1);
	return result.kind === 't'
		? `Vårt lag kom ${place} av ${result.total} på quizkväll`
		: `Jag kom ${place} av ${result.total} på quizkväll`;
}

const PNG_HEADERS = {
	'Content-Type': 'image/png',
	'Cache-Control': 'public, max-age=86400, s-maxage=604800' // Cache for 1 day, CDN for 1 week
};

export const GET: RequestHandler = async ({ url }) => {
	// Only the types that render differently; anything else is the default card.
	const requestedType = url.searchParams.get('type') ?? '';
	const type = ['quiz', 'daily', 'game'].includes(requestedType) ? requestedType : 'default';
	const gameResult = type === 'game' ? parseGameResult(url.searchParams) : null;
	const gameQuizTitle = gameResult?.quizId ? await publishedQuizTitle(gameResult.quizId) : null;

	const title =
		type === 'game' ? gameResultTitle(gameResult) : truncate(url.searchParams.get('title') || SITE_NAME, 120);
	const description =
		type === 'game'
			? truncate(gameQuizTitle ? `”${gameQuizTitle}” – alla svarade i mobilen` : 'Musikquiz där alla svarar i mobilen', 120)
			: truncate(url.searchParams.get('description') || 'Create music trivia from your Spotify playlists', 300);
	// Podium graphic for game results: the shared place is highlighted (none for the host)
	const highlightedStep = gameResult && gameResult.kind !== 'h' && (gameResult.place ?? 0) <= 3 ? gameResult.place : null;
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

	// Everything that changes the picture, after validation and capping, so arbitrary query strings
	// can't create distinct entries beyond what they'd render anyway.
	const cacheKey = JSON.stringify([type, title, description, image, type === 'daily' ? dailyMarks : '', highlightedStep]);
	const cachedPng = pngCache.get(cacheKey);
	if (cachedPng) {
		return new Response(cachedPng.slice(), { headers: PNG_HEADERS });
	}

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
					// Quiz-night podium
					...(type === 'game'
						? [
								{
									type: 'div',
									props: {
										style: { display: 'flex', alignItems: 'flex-end', gap: '14px', marginTop: '36px' },
										children: [2, 1, 3].map((step) => ({
											type: 'div',
											props: {
												style: {
													display: 'flex',
													alignItems: 'flex-start',
													justifyContent: 'center',
													width: '120px',
													height: `${{ 1: 130, 2: 96, 3: 70 }[step]}px`,
													paddingTop: '10px',
													borderRadius: '14px 14px 0 0',
													backgroundColor: step === highlightedStep ? PRIMARY_COLOR : '#2A2A2A',
													color: step === highlightedStep ? BG_COLOR : TEXT_COLOR,
													fontSize: '44px',
													fontWeight: 700
												},
												children: String(step)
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
	const png = new Uint8Array(pngData.asPng());
	pngCache.set(cacheKey, png, OG_CACHE_MS);

	return new Response(png.slice(), { headers: PNG_HEADERS });
};
