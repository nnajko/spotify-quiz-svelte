<script lang="ts">
	import { Star } from '@lucide/svelte';
	import { t } from '$lib/i18n';

	interface Props {
		// Numeric value (full stars) for read-only display, or the user's chosen value when interactive.
		value: number | null;
		// Total number of votes — drives the count label.
		count?: number;
		// Display threshold: when count is below this AND no average is shown, render an unrated state.
		minForAverage?: number;
		// When set, clicking a star calls this with the new value (1–5).
		onSelect?: (stars: number) => void;
		// Disables interaction. Pass true for read-only or while saving.
		disabled?: boolean;
		// Visual size in tailwind classes (h-N w-N).
		size?: 'sm' | 'md' | 'lg';
		// Hide the count badge entirely (useful on dense card grids).
		hideCount?: boolean;
	}

	let {
		value,
		count = 0,
		minForAverage = 3,
		onSelect,
		disabled = false,
		size = 'md',
		hideCount = false
	}: Props = $props();

	let hovered = $state<number | null>(null);
	const interactive = $derived(!!onSelect && !disabled);

	const sizeClass = $derived(size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-6 w-6' : 'h-4 w-4');
	const showAverage = $derived(value !== null && (interactive || count >= minForAverage));
	const filled = $derived(hovered ?? value ?? 0);

	function handleClick(stars: number) {
		if (!interactive) return;
		onSelect?.(stars);
	}
</script>

{#snippet starIcon(star: number)}
	{@const isFilled = filled >= star}
	{@const isHalf = !isFilled && filled >= star - 0.5}
	<Star
		class="{sizeClass} {isFilled
			? 'fill-amber-400 text-amber-400'
			: isHalf
				? 'fill-amber-400/50 text-amber-400'
				: 'text-muted-foreground/40'}"
	/>
{/snippet}

<div class="flex items-center gap-1.5">
	{#if !interactive}
		<!-- Read-only: one labelled image, not five disabled buttons for screen readers and taps -->
		<div
			class="flex items-center"
			role="img"
			aria-label={showAverage
				? $t('rating.aria.average', { values: { value: value!.toFixed(1), count } })
				: $t('rating.aria.label')}
		>
			{#each [1, 2, 3, 4, 5] as star (star)}
				<span class="px-0.5" aria-hidden="true">{@render starIcon(star)}</span>
			{/each}
		</div>
	{:else}
	<div class="flex items-center" role="radiogroup" aria-label={$t('rating.aria.label')}>
		{#each [1, 2, 3, 4, 5] as star (star)}
			<button
				type="button"
				class="-my-2 rounded px-1 py-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				onclick={() => handleClick(star)}
				onmouseenter={() => interactive && (hovered = star)}
				onmouseleave={() => interactive && (hovered = null)}
				aria-label={$t('rating.aria.starN', { values: { n: star } })}
				aria-checked={value === star}
				role="radio"
			>
				{@render starIcon(star)}
			</button>
		{/each}
	</div>
	{/if}
	{#if !hideCount}
		{#if showAverage}
			<span class="text-xs text-muted-foreground tabular-nums" aria-hidden={!interactive}>
				{value!.toFixed(1)} <span class="opacity-60">({count})</span>
			</span>
		{:else if count > 0}
			<span class="text-xs text-muted-foreground">
				{$t('rating.notEnoughVotes', { values: { count } })}
			</span>
		{/if}
	{/if}
</div>
