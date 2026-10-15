import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Quiz content is shown in the quiz details panel; the old raw-data page is gone.
export const load: PageLoad = () => {
	redirect(308, '/admin/quizzes');
};
