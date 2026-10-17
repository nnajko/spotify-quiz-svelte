<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { ChevronRight } from '@lucide/svelte';

	/** A big tappable card for one answer in the play wizard or the create hub. A link, so it can be opened in a new tab. */
	interface Props {
		href: string;
		icon: Component;
		title: string;
		description: string;
		/** Small badge next to the title, e.g. "Rekommenderat" or "Gratis". */
		badge?: string | null;
		/** Extra line under the description, e.g. "Gratis konto behövs för att vara värd". */
		note?: string | null;
		highlight?: boolean;
		compact?: boolean;
		onclick?: (event: MouseEvent) => void;
		children?: Snippet;
	}

	let { href, icon: Icon, title, description, badge = null, note = null, highlight = false, compact = false, onclick, children }: Props =
		$props();
</script>

<a
	{href}
	{onclick}
	class="group flex h-full items-start gap-4 rounded-2xl border-2 bg-card text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring {compact
		? 'p-4'
		: 'p-5 md:p-6'} {highlight ? 'border-primary/60' : 'border-border'}"
>
	<span
		class="flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary {compact ? 'size-11' : 'size-12 md:size-14'}"
		aria-hidden="true"
	>
		<Icon class={compact ? 'size-5' : 'size-6 md:size-7'} />
	</span>
	<span class="min-w-0 flex-1">
		<span class="flex flex-wrap items-center gap-2">
			<span class="font-bold {compact ? 'text-base' : 'text-lg md:text-xl'}">{title}</span>
			{#if badge}<Badge variant={highlight ? 'default' : 'secondary'} class="text-xs">{badge}</Badge>{/if}
		</span>
		<span class="mt-1 block text-sm text-muted-foreground md:text-base">{description}</span>
		{#if note}<span class="mt-2 block text-xs text-muted-foreground">{note}</span>{/if}
		{@render children?.()}
	</span>
	<ChevronRight class="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
</a>
