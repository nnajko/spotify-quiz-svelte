<script lang="ts">
	import { t } from '$lib/i18n';
	import { Check, X } from '@lucide/svelte';
	import { MC_OPTIONS } from './options';

	interface Props {
		options: string[];
		/** phone: big tap targets; tv: large text for the big screen; solo: in-page. */
		size?: 'phone' | 'tv' | 'solo';
		/** The player's own pick (locks the others). */
		selected?: number | null;
		/** The right option, once revealed. */
		correct?: number | null;
		/** How many picked each option, once revealed (host). */
		counts?: number[] | null;
		disabled?: boolean;
		onSelect?: (index: number) => void;
	}

	let { options, size = 'solo', selected = null, correct = null, counts = null, disabled = false, onSelect }: Props = $props();

	const revealed = $derived(correct !== null && correct !== undefined);
	const locked = $derived(selected !== null && selected !== undefined);
	const interactive = $derived(!!onSelect && !disabled && !locked && !revealed);

	function state(index: number): 'idle' | 'chosen' | 'dimmed' | 'correct' | 'wrong' {
		if (revealed) {
			if (index === correct) return 'correct';
			return index === selected ? 'wrong' : 'dimmed';
		}
		if (locked) return index === selected ? 'chosen' : 'dimmed';
		return 'idle';
	}

	const textSize = $derived(size === 'tv' ? 'text-2xl md:text-3xl' : size === 'phone' ? 'text-lg' : 'text-base sm:text-lg');
	const padding = $derived(size === 'tv' ? 'min-h-24 p-5' : size === 'phone' ? 'min-h-20 p-4' : 'min-h-16 p-3.5');
</script>

<div
	class="grid gap-3 {size === 'phone' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}"
	role={interactive ? 'group' : undefined}
	aria-label={$t('mc.optionsLabel')}
>
	{#each options as option, index (index)}
		{@const meta = MC_OPTIONS[index]}
		{@const s = state(index)}
		{@const Shape = meta.shape}
		<button
			type="button"
			class="group relative flex w-full items-center gap-3 rounded-xl text-left font-semibold text-mc-foreground shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring motion-reduce:transition-none {padding} {textSize} {meta.bg}
				{s === 'dimmed' ? 'opacity-35' : ''}
				{s === 'chosen' ? 'ring-4 ring-foreground/70 ring-offset-2 ring-offset-background' : ''}
				{s === 'correct' ? 'ring-4 ring-foreground ring-offset-2 ring-offset-background' : ''}
				{s === 'wrong' ? 'opacity-60' : ''}
				{interactive ? 'hover:brightness-110 active:scale-[0.98]' : 'cursor-default'}"
			disabled={!interactive}
			aria-pressed={locked ? index === selected : undefined}
			aria-label={$t('mc.optionAria', { values: { letter: meta.letter, text: option } })}
			onclick={() => interactive && onSelect?.(index)}
		>
			<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/15" aria-hidden="true">
				<Shape class="size-5 fill-current" />
			</span>
			<span class="min-w-0 flex-1 break-words leading-snug">{option}</span>
			{#if revealed && counts}
				<span class="shrink-0 rounded-md bg-black/20 px-2 py-0.5 text-base tabular-nums" aria-label={$t('mc.countAria', { values: { count: counts[index] ?? 0 } })}>
					{counts[index] ?? 0}
				</span>
			{/if}
			{#if s === 'correct'}
				<Check class="size-7 shrink-0" aria-hidden="true" />
			{:else if s === 'wrong'}
				<X class="size-7 shrink-0" aria-hidden="true" />
			{/if}
		</button>
	{/each}
</div>
