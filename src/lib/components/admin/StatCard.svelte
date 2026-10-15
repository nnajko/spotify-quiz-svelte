<script lang="ts">
	import type { Component } from 'svelte';
	import { t } from '$lib/i18n';
	import * as Card from '$lib/components/ui/card';
	import { cn } from '$lib/utils';
	import { TrendingDown, TrendingUp, Minus } from '@lucide/svelte';

	interface Props {
		label: string;
		value: string;
		icon: Component;
		/** Current and previous period, for the change badge */
		current?: number | null;
		previous?: number | null;
		hint?: string;
		href?: string;
	}

	let { label, value, icon: Icon, current = null, previous = null, hint, href }: Props = $props();

	const change = $derived.by(() => {
		if (current === null || previous === null) return null;
		if (previous === 0) return current === 0 ? 0 : null;
		return Math.round(((current - previous) / previous) * 100);
	});
</script>

<Card.Root class="gap-0 py-0">
	<svelte:element
		this={href ? 'a' : 'div'}
		{href}
		class={cn(
			'flex h-full flex-col gap-3 rounded-xl p-5',
			href && 'transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
		)}
	>
		<div class="flex items-center justify-between gap-2">
			<span class="text-sm font-medium text-muted-foreground">{label}</span>
			<span class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<Icon class="size-4" aria-hidden="true" />
			</span>
		</div>
		<div class="flex flex-wrap items-end gap-x-3 gap-y-1">
			<span class="text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
			{#if change !== null}
				<span
					class={cn(
						'mb-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums',
						change > 0 && 'bg-primary/12 text-primary',
						change < 0 && 'bg-destructive/10 text-destructive',
						change === 0 && 'bg-muted text-muted-foreground'
					)}
				>
					{#if change > 0}
						<TrendingUp class="size-3" aria-hidden="true" />
					{:else if change < 0}
						<TrendingDown class="size-3" aria-hidden="true" />
					{:else}
						<Minus class="size-3" aria-hidden="true" />
					{/if}
					{change > 0 ? '+' : ''}{change} %
					<span class="sr-only">{$t('admin.dashboard.vsPrevious')}</span>
				</span>
			{/if}
		</div>
		{#if hint}
			<p class="text-xs text-muted-foreground">{hint}</p>
		{/if}
	</svelte:element>
</Card.Root>
