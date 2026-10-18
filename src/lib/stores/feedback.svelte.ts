import { trackEvent } from '$lib/analytics';

/** Where "Tyck till" was opened from (for analytics only). */
export type FeedbackSource = 'footer' | 'menu' | 'results' | 'host' | 'player' | 'party';

/** Open state of the app-wide "Tyck till" dialog (rendered once in the root layout). */
class FeedbackStore {
	open = $state(false);

	show(source: FeedbackSource) {
		this.open = true;
		trackEvent('feedback_open', { source });
	}
}

export const feedback = new FeedbackStore();
