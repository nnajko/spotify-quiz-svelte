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

// Brand colors (the dark theme's primary and background)
const PRIMARY_COLOR = '#37C667';
const BG_COLOR = '#0F1110';
const TEXT_COLOR = '#FFFFFF';

// The logo (static/logo-dark.svg): equalizer bars [x, y, height] and the wordmark as Manrope paths
const LOGO_BARS = [
	[17, 20, 12],
	[24, 14, 24],
	[31, 18, 16]
] as const;
const LOGO_QUIZ_PATH =
	'M93.52 43.51 86.38 36.4 89.24 33.55 96.34 40.65ZM84.89 43.51Q81.21 43.51 78.55 41.91Q75.89 40.31 74.46 37.44Q73.02 34.57 73.02 30.76Q73.02 26.95 74.46 24.08Q75.89 21.21 78.55 19.61Q81.21 18.01 84.89 18.01Q88.56 18.01 91.22 19.61Q93.88 21.21 95.32 24.08Q96.75 26.95 96.75 30.76Q96.75 34.57 95.32 37.44Q93.88 40.31 91.22 41.91Q88.56 43.51 84.89 43.51ZM84.89 39.16Q87.22 39.19 88.76 38.16Q90.31 37.12 91.08 35.21Q91.86 33.31 91.86 30.76Q91.86 28.21 91.08 26.34Q90.31 24.47 88.76 23.43Q87.22 22.4 84.89 22.36Q82.56 22.33 81.01 23.36Q79.46 24.4 78.69 26.31Q77.92 28.21 77.92 30.76Q77.92 33.31 78.69 35.18Q79.46 37.05 81.01 38.09Q82.56 39.12 84.89 39.16ZM106.49 43.54Q104.33 43.54 102.97 42.81Q101.61 42.08 100.85 40.96Q100.09 39.84 99.77 38.62Q99.45 37.41 99.38 36.4Q99.31 35.4 99.31 34.94V24.64H104V33.31Q104 33.94 104.07 34.92Q104.14 35.89 104.5 36.88Q104.85 37.87 105.66 38.53Q106.47 39.19 107.95 39.19Q108.54 39.19 109.22 39Q109.9 38.82 110.5 38.28Q111.09 37.75 111.48 36.7Q111.86 35.66 111.86 33.96L114.51 35.21Q114.51 37.39 113.63 39.29Q112.74 41.2 110.97 42.37Q109.19 43.54 106.49 43.54ZM112.44 43V36.91H111.86V24.64H116.52V43ZM121.12 22.09V18.01H125.74V22.09ZM121.12 43V24.64H125.74V43ZM128.64 43V42.42L137.65 28.65H129.66V24.64H144.79V25.22L135.81 38.99H144.45V43Z';
const LOGO_LAS_PATH =
	'M148.37 43V18.01H152.99V43ZM162.69 43.51Q160.72 43.51 159.35 42.75Q157.98 42 157.28 40.73Q156.57 39.46 156.57 37.93Q156.57 36.66 156.97 35.61Q157.36 34.55 158.23 33.74Q159.11 32.94 160.59 32.39Q161.61 32.02 163.02 31.73Q164.43 31.44 166.21 31.18Q168 30.91 170.14 30.59L168.47 31.51Q168.47 29.88 167.69 29.11Q166.91 28.35 165.07 28.35Q164.05 28.35 162.95 28.84Q161.84 29.33 161.4 30.59L157.22 29.26Q157.92 26.99 159.84 25.56Q161.76 24.13 165.07 24.13Q167.5 24.13 169.39 24.88Q171.28 25.63 172.25 27.46Q172.79 28.48 172.89 29.5Q173 30.52 173 31.78V43H168.95V39.23L169.53 40.01Q168.19 41.86 166.63 42.69Q165.07 43.51 162.69 43.51ZM163.68 39.87Q164.96 39.87 165.83 39.42Q166.71 38.97 167.22 38.39Q167.74 37.81 167.93 37.42Q168.29 36.68 168.35 35.68Q168.41 34.69 168.41 34.02L169.77 34.36Q167.71 34.7 166.43 34.93Q165.16 35.16 164.38 35.35Q163.59 35.54 163 35.76Q162.32 36.03 161.9 36.34Q161.49 36.66 161.29 37.03Q161.1 37.41 161.1 37.87Q161.1 38.49 161.41 38.95Q161.72 39.4 162.3 39.63Q162.88 39.87 163.68 39.87ZM184.09 43.51Q180.62 43.51 178.49 41.94Q176.35 40.37 175.9 37.49L180.62 36.78Q180.91 38.07 181.91 38.8Q182.9 39.53 184.43 39.53Q185.69 39.53 186.37 39.05Q187.05 38.56 187.05 37.7Q187.05 37.15 186.78 36.82Q186.5 36.49 185.56 36.17Q184.62 35.84 182.63 35.32Q180.38 34.74 179.04 34.02Q177.7 33.31 177.1 32.32Q176.51 31.32 176.51 29.91Q176.51 28.14 177.41 26.84Q178.31 25.54 179.95 24.84Q181.59 24.13 183.82 24.13Q185.98 24.13 187.64 24.79Q189.31 25.46 190.34 26.68Q191.37 27.9 191.6 29.57L186.88 30.42Q186.76 29.4 185.99 28.8Q185.23 28.21 183.92 28.11Q182.65 28.02 181.87 28.45Q181.1 28.87 181.1 29.67Q181.1 30.15 181.43 30.47Q181.76 30.79 182.81 31.13Q183.85 31.47 185.99 32.02Q188.09 32.56 189.35 33.28Q190.62 34.01 191.2 35.02Q191.77 36.03 191.77 37.46Q191.77 40.28 189.73 41.89Q187.69 43.51 184.09 43.51Z';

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

const DEFAULT_TITLE = SITE_NAME;
const DEFAULT_DESCRIPTION = 'Musikquiz från din spellista – spela själv eller kör quizkväll';

/**
 * Text and cover for a card. Never taken from the query string: anyone could otherwise make
 * quizlas.se serve a branded image with any text they like. Quiz and profile cards look the data
 * up by id/username (published quizzes and public profiles only); the others use fixed texts
 * filled in with validated numbers.
 */
async function cardContent(type: string, params: URLSearchParams, gameResult: GameResult | null) {
	if (type === 'quiz') {
		const id = (params.get('id') ?? '').toLowerCase();
		if (QUIZ_ID.test(id)) {
			const { data: quiz } = await apiGet<{ title?: string; description?: string; publicationStatus?: string; coverImageUrl?: string }>(
				`/api/quizzes/${id}/public`,
				{ cacheMs: 60_000, timeoutMs: 2500 }
			);
			if (quiz?.publicationStatus === 'Approved' && quiz.title) {
				return {
					title: truncate(quiz.title, 120),
					description: truncate(quiz.description || DEFAULT_DESCRIPTION, 300),
					image: safeImageUrl(quiz.coverImageUrl ?? null)
				};
			}
		}
		return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, image: null };
	}

	if (type === 'profile') {
		const username = (params.get('u') ?? '').toLowerCase();
		if (/^[a-z0-9-]{1,30}$/.test(username)) {
			const { data: profile } = await apiGet<{ displayName?: string; quizCount?: number }>(
				`/api/users/${encodeURIComponent(username)}/profile`,
				{ cacheMs: 60_000, timeoutMs: 2500 }
			);
			if (profile?.displayName) {
				const count = profile.quizCount ?? 0;
				return {
					title: truncate(profile.displayName, 120),
					description: `Musikquiz av ${truncate(profile.displayName, 60)}. ${count} ${count === 1 ? 'publikt quiz' : 'publika quiz'}.`,
					image: null
				};
			}
		}
		return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, image: null };
	}

	if (type === 'daily') {
		const number = Number(params.get('n'));
		const score = Number(params.get('s'));
		const shared = Number.isInteger(number) && number >= 1 && number <= 100_000 && Number.isInteger(score) && score >= 0 && score <= 5;
		return shared
			? {
					title: `${score}/5 på Dagens låtutmaning #${number}`,
					description: 'Fem låtar, samma för alla. Gissa artist och titel och se om du kan slå resultatet.',
					image: null
				}
			: { title: 'Dagens låtutmaning', description: 'Fem låtar. Samma för alla. En ny utmaning varje dag.', image: null };
	}

	if (type === 'game') {
		const gameQuizTitle = gameResult?.quizId ? await publishedQuizTitle(gameResult.quizId) : null;
		return {
			title: gameResultTitle(gameResult),
			description: truncate(gameQuizTitle ? `”${gameQuizTitle}” – alla svarade i mobilen` : 'Musikquiz där alla svarar i mobilen', 120),
			image: null
		};
	}

	return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, image: null };
}

const QUIZ_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const GET: RequestHandler = async ({ url }) => {
	// Only the types that render differently; anything else is the default card.
	const requestedType = url.searchParams.get('type') ?? '';
	const cardType = ['quiz', 'daily', 'game', 'profile'].includes(requestedType) ? requestedType : 'default';
	// Profiles render like the default card, just with their own text.
	const type = cardType === 'profile' ? 'default' : cardType;
	const gameResult = type === 'game' ? parseGameResult(url.searchParams) : null;
	const { title, description, image } = await cardContent(cardType, url.searchParams, gameResult);
	// Podium graphic for game results: the shared place is highlighted (none for the host)
	const highlightedStep = gameResult && gameResult.kind !== 'h' && (gameResult.place ?? 0) <= 3 ? gameResult.place : null;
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
												'linear-gradient(180deg, rgba(15,17,16,0.4) 0%, rgba(15,17,16,0.8) 60%, rgba(15,17,16,1) 100%)'
										}
									}
								}
							]
						: []),
					// Logo: the Q mark and wordmark as paths (satori can't use CSS variables or the site font)
					{
						type: 'svg',
						props: {
							width: 316,
							height: 100,
							viewBox: '0 0 202 64',
							style: { marginBottom: '40px' },
							children: [
								{
									type: 'g',
									props: {
										transform: 'translate(8 6)',
										children: [
											{
												type: 'circle',
												props: {
													cx: 26,
													cy: 26,
													r: 21,
													fill: 'none',
													stroke: PRIMARY_COLOR,
													strokeWidth: 6,
													strokeLinecap: 'round',
													strokeDasharray: '110 25',
													transform: 'rotate(-35 26 26)'
												}
											},
											...LOGO_BARS.map(([x, y, height]) => ({
												type: 'rect',
												props: { x, y, width: 4, height, rx: 2, fill: PRIMARY_COLOR }
											})),
											{
												type: 'path',
												props: { d: 'M38 38 49 49', stroke: PRIMARY_COLOR, strokeWidth: 6, strokeLinecap: 'round' }
											}
										]
									}
								},
								{ type: 'path', props: { d: LOGO_QUIZ_PATH, fill: TEXT_COLOR } },
								{ type: 'path', props: { d: LOGO_LAS_PATH, fill: PRIMARY_COLOR } }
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
