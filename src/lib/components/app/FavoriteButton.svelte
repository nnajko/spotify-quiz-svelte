<script lang="ts">
	import { Bookmark } from '@lucide/svelte';
	import { t } from '$lib/i18n';

	interface Props {
		favorited: boolean;
		count?: number;
		onToggle?: () => void;
		disabled?: boolean;
		size?: 'sm' | 'md';
		showCount?: boolean;
	}

	let {
		favorited,
		count = 0,
		onToggle,
		disabled = false,
		size = 'md',
		showCount = true
	}: Props = $props();

	const interactive = $derived(!!onToggle && !disabled);
	const iconClass = $derived(size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4');
</script>

<button
	type="button"
	class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs max-sm:min-h-9 max-sm:px-2.5 transition-colors {favorited
		? 'border-primary bg-primary/10 text-primary'
		: 'border-input bg-card text-muted-foreground hover:bg-muted'} {interactive
		? 'cursor-pointer'
		: 'cursor-default'}"
	onclick={(e) => {
		e.preventDefault();
		e.stopPropagation();
		if (interactive) onToggle?.();
	}}
	disabled={!interactive}
	aria-pressed={favorited}
	aria-label={favorited ? $t('favorites.remove') : $t('favorites.add')}
>
	<Bookmark class="{iconClass} {favorited ? 'fill-current' : ''}" />
	{#if showCount && count > 0}
		<span class="tabular-nums">{count}</span>
	{/if}
</button>
