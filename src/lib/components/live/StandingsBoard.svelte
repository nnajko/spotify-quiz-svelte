<script lang="ts" module>
	export interface StandingsEntry {
		key: string;
		name: string;
		/** Secondary text, e.g. the player's team */
		detail?: string | null;
		score: number;
		rank: number;
		/** Rank before the last question, or null before any reveal */
		previousRank: number | null;
		/** Points from the last question */
		lastPoints: number;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { t } from '$lib/i18n';
	import { ArrowDown, ArrowUp } from '@lucide/svelte';

	interface Props {
		entries: StandingsEntry[];
		/** How many rows to show (the rest are cut off after sorting) */
		limit?: number;
		label: string;
	}

	let { entries, limit = 5, label }: Props = $props();

	const reducedMotion =
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// Rows start in last question's order and then move to the new one, so everyone sees who climbed.
	// With reduced motion they're shown in the final order right away.
	let settled = $state(reducedMotion);

	const byPrevious = (a: StandingsEntry, b: StandingsEntry) =>
		(a.previousRank ?? a.rank) - (b.previousRank ?? b.rank) || a.name.localeCompare(b.name, 'sv');
	const byCurrent = (a: StandingsEntry, b: StandingsEntry) => a.rank - b.rank || a.name.localeCompare(b.name, 'sv');

	// The same set of rows in both orders (top N now, plus anyone who was in the top N before and
	// dropped out, so they can visibly move down before being cut).
	const rows = $derived.by(() => {
		const current = [...entries].sort(byCurrent).slice(0, limit);
		if (settled) return current;
		const keys = new Set(current.map((e) => e.key));
		const previousTop = [...entries].sort(byPrevious).slice(0, limit);
		for (const e of previousTop) if (!keys.has(e.key)) keys.add(e.key);
		return entries.filter((e) => keys.has(e.key)).sort(byPrevious);
	});

	// Count the "+24" up while the rows move
	const progress = new Tween(reducedMotion ? 1 : 0, { duration: 900, easing: cubicOut });

	onMount(() => {
		if (reducedMotion) return;
		const timer = setTimeout(() => {
			settled = true;
			void progress.set(1);
		}, 600);
		return () => clearTimeout(timer);
	});

	function change(entry: StandingsEntry): number {
		return entry.previousRank === null ? 0 : entry.previousRank - entry.rank;
	}
</script>

<ol class="mx-auto w-full max-w-3xl space-y-3" aria-label={label}>
	{#each rows as entry (entry.key)}
		{@const moved = change(entry)}
		<li
			animate:flip={{ duration: reducedMotion ? 0 : 700, easing: cubicOut }}
			class="flex items-center gap-4 rounded-xl border-2 bg-card px-5 py-3 text-[clamp(1.25rem,2.4vw,2rem)] font-bold {entry.rank === 1 && settled
				? 'border-primary bg-primary/10'
				: ''}"
		>
			<span class="w-10 shrink-0 text-center tabular-nums text-muted-foreground">{settled ? entry.rank : (entry.previousRank ?? entry.rank)}</span>
			<span class="min-w-0 flex-1">
				<span class="block truncate">{entry.name}</span>
				{#if entry.detail}<span class="block truncate text-base font-medium text-muted-foreground">{entry.detail}</span>{/if}
			</span>
			{#if settled && moved !== 0}
				<span
					class="flex shrink-0 items-center gap-0.5 text-lg {moved > 0 ? 'text-primary' : 'text-destructive'}"
					aria-label={moved > 0
						? $t('standings.up', { values: { count: moved } })
						: $t('standings.down', { values: { count: -moved } })}
				>
					{#if moved > 0}<ArrowUp class="size-5" aria-hidden="true" />{:else}<ArrowDown class="size-5" aria-hidden="true" />{/if}
					<span aria-hidden="true">{Math.abs(moved)}</span>
				</span>
			{/if}
			{#if entry.lastPoints > 0}
				<span class="shrink-0 text-lg font-semibold tabular-nums text-primary">
					+{Math.round(entry.lastPoints * progress.current)}
				</span>
			{/if}
			<span class="w-20 shrink-0 text-right tabular-nums">
				{Math.round(entry.score - entry.lastPoints * (1 - progress.current))}
			</span>
		</li>
	{/each}
</ol>
