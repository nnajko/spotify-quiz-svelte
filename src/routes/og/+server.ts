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

export const GET: RequestHandler = async ({ url }) => {
	const title = url.searchParams.get('title') || SITE_NAME;
	const description = url.searchParams.get('description') || 'Create music trivia from your Spotify playlists';
	const type = url.searchParams.get('type') || 'default'; // 'default' | 'quiz' | 'profile'
	const image = url.searchParams.get('image'); // Optional cover image URL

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
											{
												type: 'span',
												props: {
													style: {
														fontSize: '32px',
														color: BG_COLOR
													},
													children: '♪'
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

	return new Response(pngBuffer, {
		headers: {
			'Content-Type': 'image/png',
			'Cache-Control': 'public, max-age=86400, s-maxage=604800' // Cache for 1 day, CDN for 1 week
		}
	});
};
