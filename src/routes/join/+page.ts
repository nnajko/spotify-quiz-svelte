import { redirect } from '@sveltejs/kit';
import { JOIN_CODE_PATTERN, normalizeJoinCode } from '$lib/live/game-connection';
import type { PageLoad } from './$types';

/** Links and QR codes may carry the code as ?code=ABC234; send them straight to the game. */
export const load: PageLoad = ({ url }) => {
	const code = normalizeJoinCode(url.searchParams.get('code') ?? '');
	if (JOIN_CODE_PATTERN.test(code)) redirect(307, `/join/${code}`);
};
