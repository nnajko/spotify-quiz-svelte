<script lang="ts">
	import { t } from '$lib/i18n';
	import { Progress } from '$lib/components/ui/progress';
	import { MC_ANSWER_SECONDS } from './options';

	interface Props {
		/** Changes for every question, which restarts the countdown. */
		questionKey: string;
		seconds?: number;
		size?: 'sm' | 'lg';
		/** Called once when the countdown reaches zero (e.g. to lock the answer buttons). */
		onExpire?: () => void;
	}

	let { questionKey, seconds = MC_ANSWER_SECONDS, size = 'sm', onExpire }: Props = $props();

	// Points and the answer deadline come from the server's own clock (it reveals automatically
	// when the window ends). This starts when the question appears here, so it may be a moment
	// behind the server, never ahead of it.
	let left = $state(MC_ANSWER_SECONDS);

	$effect(() => {
		void questionKey;
		const total = seconds;
		const start = performance.now();
		left = total;
		const timer = setInterval(() => {
			left = Math.max(0, total - (performance.now() - start) / 1000);
			if (left <= 0) {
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
