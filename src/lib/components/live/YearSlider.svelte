<script lang="ts">
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import { Minus, Plus, CalendarDays } from '@lucide/svelte';
	import { YEAR_MIN, defaultYearGuess, yearMax } from '$lib/utils/year-guess';

	interface Props {
		/** The guess, or null until the player has moved the slider. */
		value: number | null;
		id?: string;
		/** Bigger controls for phones. */
		size?: 'default' | 'lg';
	}

	let { value = $bindable(null), id = 'year-guess', size = 'default' }: Props = $props();

	const max = yearMax();
	const shown = $derived(value ?? defaultYearGuess());

	function set(next: number) {
		value = Math.min(max, Math.max(YEAR_MIN, Math.round(next)));
	}
</script>

<div class="space-y-3 rounded-xl border bg-muted/30 p-4">
	<div class="flex items-center justify-between gap-3">
		<label for={id} class="flex items-center gap-2 text-lg font-semibold">
			<CalendarDays class="size-5 text-primary" aria-hidden="true" />
			{$t('extras.slider.label')}
		</label>
		<output
			for={id}
			class="font-extrabold tabular-nums {size === 'lg' ? 'text-4xl' : 'text-3xl'} {value === null ? 'text-muted-foreground/60' : 'text-primary'}"
			aria-live="polite"
		>
			{shown}
		</output>
	</div>
	<div class="flex items-center gap-3">
		<Button
			type="button"
			variant="outline"
			size="icon"
			class={size === 'lg' ? 'size-12 shrink-0' : 'size-10 shrink-0'}
			aria-label={$t('extras.slider.decrease')}
			onclick={() => set(shown - 1)}
		>
			<Minus class="size-5" />
		</Button>
		<input
			{id}
			type="range"
			min={YEAR_MIN}
			{max}
			step="1"
			value={shown}
			aria-valuetext={value === null ? $t('extras.slider.noGuess') : String(value)}
			class="year-range h-12 w-full cursor-pointer"
			oninput={(e) => set(Number(e.currentTarget.value))}
		/>
		<Button
			type="button"
			variant="outline"
			size="icon"
			class={size === 'lg' ? 'size-12 shrink-0' : 'size-10 shrink-0'}
			aria-label={$t('extras.slider.increase')}
			onclick={() => set(shown + 1)}
		>
			<Plus class="size-5" />
		</Button>
	</div>
	<div class="flex justify-between text-xs text-muted-foreground" aria-hidden="true">
		<span>{YEAR_MIN}</span>
		<span>{value === null ? $t('extras.slider.hint') : ''}</span>
		<span>{max}</span>
	</div>
</div>

<style>
	.year-range {
		appearance: none;
		background: transparent;
	}

	.year-range::-webkit-slider-runnable-track {
		height: 0.5rem;
		border-radius: 9999px;
		background: color-mix(in oklch, var(--muted-foreground) 35%, transparent);
	}

	.year-range::-moz-range-track {
		height: 0.5rem;
		border-radius: 9999px;
		background: color-mix(in oklch, var(--muted-foreground) 35%, transparent);
	}

	.year-range::-webkit-slider-thumb {
		appearance: none;
		margin-top: -0.75rem;
		width: 2rem;
		height: 2rem;
		border-radius: 9999px;
		background: var(--primary);
		border: 3px solid var(--background);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.3);
	}

	.year-range::-moz-range-thumb {
		width: 2rem;
		height: 2rem;
		border-radius: 9999px;
		background: var(--primary);
		border: 3px solid var(--background);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.3);
	}

	.year-range:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 4px;
		border-radius: 9999px;
	}
</style>
