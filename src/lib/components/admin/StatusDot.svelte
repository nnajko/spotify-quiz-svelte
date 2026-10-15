<script lang="ts">
	import { cn } from '$lib/utils';
	import type { Snippet } from 'svelte';

	type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

	let { tone = 'neutral', class: className = '', children }: { tone?: Tone; class?: string; children: Snippet } =
		$props();

	const styles: Record<Tone, string> = {
		neutral: 'bg-muted text-muted-foreground',
		success: 'bg-primary/12 text-primary ring-primary/30',
		warning: 'bg-warning/15 text-foreground ring-warning/40',
		danger: 'bg-destructive/10 text-destructive ring-destructive/30',
		info: 'bg-info/12 text-foreground ring-info/35'
	};
	const dots: Record<Tone, string> = {
		neutral: 'bg-muted-foreground/60',
		success: 'bg-primary',
		warning: 'bg-warning',
		danger: 'bg-destructive',
		info: 'bg-info'
	};
</script>

<span
	class={cn(
		'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-transparent ring-inset',
		styles[tone],
		className
	)}
>
	<span class={cn('size-1.5 rounded-full', dots[tone])} aria-hidden="true"></span>
	{@render children()}
</span>
