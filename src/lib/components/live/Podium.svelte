<script lang="ts">
	import { t } from '$lib/i18n';
	import { Crown } from '@lucide/svelte';

	export interface PodiumEntry {
		key: string;
		name: string;
		score: number;
		/** Position in the list (1-3), matching the numbered leaderboards. */
		place: number;
		/** The viewer (or the viewer's team). */
		highlight?: boolean;
	}

	interface Props {
		/** Top entries, best first. Only the first three are shown. */
		entries: PodiumEntry[];
		label: string;
		/** Bigger type for the TV screen. */
		size?: 'phone' | 'tv';
		highlightLabel?: string;
	}

	let { entries, label, size = 'phone', highlightLabel }: Props = $props();

	// Classic podium order: 2nd, 1st, 3rd
	const slots = $derived(
		[entries[1], entries[0], entries[2]]
			.map((entry, i) => (entry ? { entry, step: [2, 1, 3][i] } : null))
			.filter((slot) => slot !== null)
	);

	const stepHeight: Record<number, string> = { 1: 'h-28', 2: 'h-20', 3: 'h-14' };
	const tvStepHeight: Record<number, string> = { 1: 'h-48', 2: 'h-36', 3: 'h-24' };
</script>

<figure class="podium w-full" aria-label={label}>
	<ol class="flex items-end justify-center gap-2 {size === 'tv' ? 'gap-4' : ''}">
		{#each slots as { entry, step }, i (entry.key)}
			<li
				class="flex min-w-0 flex-1 flex-col items-center gap-1.5 {size === 'tv' ? 'max-w-64' : 'max-w-32'}"
				style="--podium-delay: {i * 120}ms"
				aria-label="{$t('guestEnd.placeLabel', { values: { place: entry.place } })}: {entry.name}, {entry.score}"
			>
				{#if step === 1}
					<Crown class="{size === 'tv' ? 'size-10' : 'size-7'} text-warning" aria-hidden="true" />
				{/if}
				<span
					class="w-full truncate text-center font-semibold {size === 'tv' ? 'text-2xl' : 'text-sm'} {entry.highlight ? 'text-primary' : ''}"
				>
					{entry.name}
				</span>
				{#if entry.highlight && highlightLabel}
					<span class="-mt-1 text-xs font-medium text-primary">({highlightLabel})</span>
				{/if}
				<span class="tabular-nums text-muted-foreground {size === 'tv' ? 'text-xl' : 'text-xs'}">{entry.score}</span>
				<div
					class="podium-step flex w-full items-start justify-center rounded-t-lg pt-2 font-extrabold
						{size === 'tv' ? `${tvStepHeight[step]} text-5xl` : `${stepHeight[step]} text-2xl`}
						{step === 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}
						{entry.highlight && step !== 1 ? 'ring-2 ring-primary ring-inset' : ''}"
					aria-hidden="true"
				>
					{entry.place}
				</div>
			</li>
		{/each}
	</ol>
</figure>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.podium-step {
			transform-origin: bottom;
			animation: podium-rise 600ms cubic-bezier(0.22, 1, 0.36, 1) both;
			animation-delay: var(--podium-delay, 0ms);
		}
	}

	@keyframes podium-rise {
		from {
			transform: scaleY(0);
		}
		to {
			transform: scaleY(1);
		}
	}
</style>
