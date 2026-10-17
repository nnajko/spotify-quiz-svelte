import { error } from '@sveltejs/kit';
import { parsePlayPath } from '$lib/utils/play-wizard';
import type { PageLoad } from './$types';

/** /spela and its steps (/spela/tillsammans/mobil/musik …). Unknown paths are a real 404. */
export const load: PageLoad = ({ params }) => {
	const choice = parsePlayPath(params.path ?? '');
	if (!choice) error(404, 'Not found');
	return { choice };
};
