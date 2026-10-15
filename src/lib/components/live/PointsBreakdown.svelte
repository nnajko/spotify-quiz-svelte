<script lang="ts">
	import { t } from '$lib/i18n';
	import { Zap } from '@lucide/svelte';
	import type { LiveGamePointsBreakdown } from '$lib/types/live-game';

	interface Props {
		breakdown: LiveGamePointsBreakdown;
		/** Compact chips for the host's results list. */
		size?: 'sm' | 'default';
	}

	let { breakdown, size = 'default' }: Props = $props();

	const parts = $derived(
		[
			{ key: 'artist', label: $t('extras.breakdown.artist'), points: breakdown.artist },
			{ key: 'answer', label: $t('extras.breakdown.answer'), points: breakdown.answer },
			{ key: 'year', label: $t('extras.breakdown.year'), points: breakdown.year }
		].filter((part) => part.points > 0)
	);
	const chip = $derived(size === 'sm' ? 'px-1.5 py-0.5 text-xs' : 'px-2.5 py-1 text-sm');
</script>

{#if parts.length > 0 || breakdown.speed > 0 || breakdown.multiplier > 1}
	<ul class="flex flex-wrap items-center gap-1.5" aria-label={$t('extras.breakdown.label')}>
		{#each parts as part (part.key)}
			<li class="rounded-full bg-muted font-medium tabular-nums {chip}">{part.label} +{part.points}</li>
		{/each}
		{#if breakdown.speed > 0}
			<li class="flex items-center gap-1 rounded-full bg-warning/20 font-semibold text-foreground ring-1 ring-warning/50 tabular-nums {chip}">
				<Zap class="{size === 'sm' ? 'size-3' : 'size-3.5'} text-warning" aria-hidden="true" />
				{$t('extras.speedToast', { values: { points: breakdown.speed } })}
			</li>
		{/if}
		{#if breakdown.multiplier > 1}
			<li class="rounded-full bg-primary font-bold text-primary-foreground {chip}">{$t('extras.breakdown.double')}</li>
		{/if}
	</ul>
{/if}
