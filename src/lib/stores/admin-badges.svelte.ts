import { getAdminBadges } from '$lib/api/admin';
import type { AdminBadges } from '$lib/types/admin';

const POLL_MS = 60_000;

/** Sidebar counts for the admin backoffice, polled while an admin page is open. */
class AdminBadgesStore {
	counts = $state<AdminBadges>({ pendingReview: 0, openReports: 0, unreadMessages: 0, moderationFlagged: 0 });
	#timer: ReturnType<typeof setInterval> | undefined;
	#subscribers = 0;

	/** Re-fetch now, e.g. after approving a quiz or closing a report. */
	async refresh(): Promise<void> {
		const result = await getAdminBadges();
		if (result.success) this.counts = result.data;
	}

	/** Start polling; returns a stop function suitable for onMount. */
	start(): () => void {
		this.#subscribers++;
		if (this.#subscribers === 1) {
			void this.refresh();
			this.#timer = setInterval(() => void this.refresh(), POLL_MS);
		}
		return () => {
			this.#subscribers--;
			if (this.#subscribers === 0) clearInterval(this.#timer);
		};
	}
}

export const adminBadges = new AdminBadgesStore();
