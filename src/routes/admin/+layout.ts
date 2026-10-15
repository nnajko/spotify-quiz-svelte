import { loadAdminMessages } from '$lib/i18n';
import type { LayoutLoad } from './$types';

// Backoffice texts are split out of the main dictionary; load them before any admin page renders.
export const load: LayoutLoad = async () => {
	await loadAdminMessages();
};
