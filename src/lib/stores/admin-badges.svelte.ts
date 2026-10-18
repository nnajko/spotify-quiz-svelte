import { getAdminBadges } from '$lib/api/admin';
import type { AdminBadges } from '$lib/types/admin';

const POLL_MS = 60_000;

/** Sidebar counts for the admin backoffice, polled while an admin page is open. */
class AdminBadgesStore {
	counts = $state<AdminBadges>({ pendingReview: 0, openReports: 0, unreadMessages: 0, moderationFlagged: 0, songPlaybackFailures: 0 });
	#timer: ReturnType<typeof setInterval> | undefined;
	#subscribers = 0;

	/** Re-fetch now, e.g. after approving a quiz or closing a report. */
	async refresh(): Promise<void> {
		const result = await getAdminBadges();
		if (result.success) this.counts = result.data;
	}

	#lastRefresh = 0;

	// Hidden tabs don't poll; coming back refreshes right away if the counts are stale.
	#onVisibilityChange = () => {
		if (!document.hidden && Date.now() - this.#lastRefresh >= POLL_MS) void this.#poll();
	};

	async #poll(): Promise<void> {
		if (document.hidden) return;
		this.#lastRefresh = Date.now();
		await this.refresh();
	}

	/** Start polling; returns a stop function suitable for onMount. */
	start(): () => void {
		this.#subscribers++;
		if (this.#subscribers === 1) {
			void this.#poll();
			this.#timer = setInterval(() => void this.#poll(), POLL_MS);
			document.addEventListener('visibilitychange', this.#onVisibilityChange);
		}
		return () => {
			this.#subscribers--;
			if (this.#subscribers === 0) {
				clearInterval(this.#timer);
				document.removeEventListener('visibilitychange', this.#onVisibilityChange);
			}
		};
	}
}

export const adminBadges = new AdminBadgesStore();
