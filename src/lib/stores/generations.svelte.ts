import { get } from 'svelte/store';
import { goto } from '$app/navigation';
import { toast } from 'svelte-sonner';
import { getPendingQuizzes, getQuiz } from '$lib/api/quizzes';
import { t } from '$lib/i18n';
import { trackFunnel } from '$lib/analytics';
import { credits } from '$lib/stores/credits.svelte';
import type { PendingQuiz } from '$lib/types/api';

/**
 * Tracks quizzes being generated in the background, on any app page. Polls while something
 * is pending, and when a generation finishes opens the ready screen (or offers it in a toast).
 */
const POLL_MS = 5000;

let pending = $state<PendingQuiz[]>([]);
let hasLoaded = $state(false);
let timer: ReturnType<typeof setTimeout> | null = null;
let polling = false;
/** When start() last loaded the state; navigating between pages re-runs start() via the navbar. */
let lastStartedAt = 0;
const START_STALE_MS = 30_000;
const listeners = new Set<() => void>();

/** Rough total generation time used for the progress estimate. */
export const ESTIMATED_GENERATION_SECONDS = 120;

/** Phase as a step number: 1 = fetching songs, 2 = writing questions, 3 = done. */
export function phaseStep(phase: PendingQuiz['phase']): 1 | 2 | 3 {
	if (phase === 'GeneratingQuiz') return 2;
	if (phase === 'Completed') return 3;
	return 1;
}

async function notifyFinished(quizId: string) {
	const translate = get(t);
	const result = await getQuiz(quizId);
	if (result.success) {
		trackFunnel('quiz_generated');
		const readyUrl = `/quizzes/${quizId}/ready`;
		// Someone waiting on the create page or the quiz list goes straight to the next step;
		// anywhere else (e.g. mid-game) the toast offers it without interrupting.
		const path = window.location.pathname;
		if (path === '/quizzes' || path === '/quizzes/new') {
			toast.success(translate('ux.generation.readyTitle'), { description: result.data.title });
			goto(readyUrl);
		} else {
			toast.success(translate('ux.generation.readyTitle'), {
				description: result.data.title,
				duration: 15000,
				action: { label: translate('ux.generation.play'), onClick: () => goto(readyUrl) },
				cancel: { label: translate('ux.generation.edit'), onClick: () => goto(`/quizzes/${quizId}`) }
			});
		}
	} else {
		// The job failed and the credit was refunded
		toast.error(translate('ux.generation.failedTitle'), { description: translate('ux.generation.failedDescription') });
		credits.fetch();
	}
	for (const listener of listeners) listener();
}

async function refresh(): Promise<void> {
	const result = await getPendingQuizzes();
	if (!result.success) return;

	const active = result.data.filter((p) => p.phase !== 'Completed' && p.phase !== 'Failed');
	const stillPending = new Set(active.map((p) => p.quizId));
	const finished = hasLoaded ? pending.filter((p) => !stillPending.has(p.quizId)) : [];

	pending = active;
	hasLoaded = true;
	for (const done of finished) void notifyFinished(done.quizId);
}

function schedule() {
	if (timer) clearTimeout(timer);
	timer = setTimeout(async () => {
		timer = null;
		await refresh();
		if (polling && pending.length > 0) schedule();
		else polling = false;
	}, POLL_MS);
}

export const generations = {
	get pending() {
		return pending;
	},
	get count() {
		return pending.length;
	},
	/** Loads the current state and keeps polling while anything is pending. */
	async start() {
		// Polling already keeps the state fresh; otherwise reload at most every 30 s.
		if (polling || (hasLoaded && Date.now() - lastStartedAt < START_STALE_MS)) return;
		lastStartedAt = Date.now();
		await refresh();
		if (pending.length > 0 && !polling) {
			polling = true;
			schedule();
		}
	},
	/** Call right after starting a generation so polling begins immediately. */
	kick() {
		polling = true;
		void refresh().then(() => schedule());
	},
	stop() {
		polling = false;
		if (timer) clearTimeout(timer);
		timer = null;
		pending = [];
		hasLoaded = false;
		lastStartedAt = 0;
	},
	/** Called when a generation finishes; returns an unsubscribe function. */
	onFinished(listener: () => void): () => void {
		listeners.add(listener);
		return () => listeners.delete(listener);
	}
};
