<script lang="ts">
	import { t } from '$lib/i18n';
	import type { PartyDecades } from '$lib/types/api';

	interface Props {
		/** Decades with enough songs (from /api/party/decades); null shows only "Alla". */
		decades: PartyDecades | null;
		/** The chosen decade (e.g. 1980), or null for all songs. */
		value: number | null;
		onchange: (decade: number | null) => void;
		/** Accessible name of the group. */
		label: string;
		/** One scrollable row instead of wrapping (keeps a fixed height, e.g. in the landing hero). */
		singleRow?: boolean;
		class?: string;
	}

	let { decades, value, onchange, label, singleRow = false, class: className = '' }: Props = $props();

	const options = $derived<(number | null)[]>([null, ...(decades?.decades.map((d) => d.decade) ?? [])]);
	const buttons: HTMLButtonElement[] = [];

	/** Arrow keys move the selection, as in the ARIA radio group pattern. */
	function onKeydown(event: KeyboardEvent, index: number) {
		const last = options.length - 1;
		const target =
			event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (index === last ? 0 : index + 1)
			: event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (index === 0 ? last : index - 1)
			: null;
		if (target === null) return;
		event.preventDefault();
		onchange(options[target]);
		buttons[target]?.focus();
	}
</script>

<div
	role="radiogroup"
	aria-label={label}
	class="flex gap-1.5 {singleRow
		? 'overflow-x-auto pb-1 pr-6 [mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] [scrollbar-width:none]'
		: 'flex-wrap'} {className}"
>
	{#each options as decade, i (decade ?? 'all')}
		<button
			bind:this={buttons[i]}
			type="button"
			role="radio"
			aria-checked={value === decade}
			tabindex={value === decade ? 0 : -1}
			onclick={() => onchange(decade)}
			onkeydown={(e) => onKeydown(e, i)}
			class="shrink-0 rounded-full border px-3.5 py-1 max-sm:py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring {value ===
			decade
				? 'border-primary bg-primary text-primary-foreground'
				: 'bg-background hover:border-primary hover:text-primary'}"
		>
			{decade === null ? $t('party.library.all') : $t('party.library.decade', { values: { decade: String(decade % 100).padStart(2, '0') } })}
		</button>
	{/each}
</div>
