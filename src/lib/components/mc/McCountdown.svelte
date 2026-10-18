<script lang="ts">
	import { t } from '$lib/i18n';
	import { Progress } from '$lib/components/ui/progress';
	import { MC_ANSWER_SECONDS } from './options';
	import { elapsedSince } from '$lib/live/server-clock';

	interface Props {
		/** Changes for every question, which restarts the countdown. */
		questionKey: string;
		/** Length of the answer window (30 s for party, the song; 20 s for trivia). */
		seconds?: number;
		/**
		 * When the question opened on the server (ISO). With it the countdown follows the server's
		 * clock – the same source the song is synced to – instead of starting when it appears here.
		 */
		openedAt?: string | null;
		size?: 'sm' | 'lg';
		/** Called once when the countdown reaches zero (e.g. to lock the answer buttons). */
		onExpire?: () => void;
		/** While the game is paused: the frozen seconds left; the countdown stands still. */
		frozenSeconds?: number | null;
	}

	let { questionKey, seconds = MC_ANSWER_SECONDS, openedAt = null, size = 'sm', onExpire, frozenSeconds = null }: Props = $props();

	// Points and the answer deadline come from the server's own clock (it reveals automatically
	// when the window ends). Without openedAt this starts when the question appears here, so it may
	// be a moment behind the server, never ahead of it.
	let left = $state(MC_ANSWER_SECONDS);

	$effect(() => {
		void questionKey;
		const total = seconds;
		const opened = openedAt;
		if (frozenSeconds != null) {
			// Paused: show the remaining time and wait; resuming moves openedAt on the server
			left = Math.max(0, Math.min(total, frozenSeconds));
			return;
		}
		const start = performance.now();
		const remaining = () => {
			const elapsed = elapsedSince(opened);
			return Math.max(0, total - (elapsed ?? (performance.now() - start) / 1000));
		};
		left = remaining();
		let expired = false;
		const timer = setInterval(() => {
			left = remaining();
			if (left <= 0 && !expired) {
				expired = true;
				clearInterval(timer);
				onExpire?.();
			}
		}, 200);
		return () => clearInterval(timer);
	});

	const whole = $derived(Math.ceil(left));
</script>

<div class="flex items-center gap-3" role="timer" aria-live="off" aria-label={$t('mc.secondsLeft', { values: { seconds: whole } })}>
	<Progress value={(left / seconds) * 100} class="{size === 'lg' ? 'h-3' : 'h-2'} flex-1" />
	<span class="w-10 text-right font-bold tabular-nums {size === 'lg' ? 'text-3xl' : 'text-lg'} {whole <= 5 ? 'text-destructive' : ''}">
		{whole}
	</span>
</div>
