<script lang="ts">
	import { t } from '$lib/i18n';
	import { Input } from '$lib/components/ui/input';
	import { Search, X } from '@lucide/svelte';
	import { untrack } from 'svelte';

	interface Props {
		value: string;
		placeholder: string;
		/** Called after the user pauses typing */
		onSearch: (value: string) => void;
	}

	let { value, placeholder, onSearch }: Props = $props();

	let text = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;

	// Follow outside changes (back button, reset) without clobbering what is being typed. Only
	// `value` is tracked: reading `text` here would re-run this on every keystroke and wipe the input.
	$effect.pre(() => {
		const next = value;
		untrack(() => {
			if (next !== text.trim()) text = next;
		});
	});

	function onInput() {
		clearTimeout(timer);
		timer = setTimeout(() => onSearch(text.trim()), 300);
	}

	function clear() {
		clearTimeout(timer);
		text = '';
		onSearch('');
	}
</script>

<div class="relative w-full sm:w-72">
	<Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
	<Input
		type="search"
		class="h-8 pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
		{placeholder}
		aria-label={placeholder}
		bind:value={text}
		oninput={onInput}
		onkeydown={(e) => {
			if (e.key === 'Escape' && text) {
				e.preventDefault();
				clear();
			}
		}}
	/>
	{#if text}
		<button
			type="button"
			class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			onclick={clear}
			aria-label={$t('admin.table.clearSearch')}
		>
			<X class="size-3.5" aria-hidden="true" />
		</button>
	{/if}
</div>
