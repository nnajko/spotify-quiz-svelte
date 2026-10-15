<script lang="ts">
	import { t } from '$lib/i18n';
	import { ArrowRight } from '@lucide/svelte';
	import { getSeason } from '$lib/seasons';

	interface Props {
		slug: string;
		year: number;
		class?: string;
	}

	let { slug, year, class: className = '' }: Props = $props();

	const season = $derived(getSeason(slug));
</script>

{#if season}
	<a
		href="/{season.slug}"
		class="group flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 pr-4 text-left transition-colors hover:border-primary/60 hover:bg-primary/10 {className}"
	>
		<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
			<season.icon class="h-5 w-5" />
		</span>
		<span class="min-w-0 flex-1">
			<span class="block text-xs font-semibold uppercase tracking-wider text-primary">
				{$t('seasons.common.activeNow')}
			</span>
			<span class="block font-medium leading-snug">
				{$t('seasons.common.promoTitle', { values: { name: $t(`seasons.${season.slug}.name`), year } })}
			</span>
		</span>
		<span class="hidden shrink-0 items-center gap-1 text-sm font-medium text-primary sm:flex">
			{$t('seasons.common.promoCta')}
			<ArrowRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
		</span>
		<ArrowRight class="h-4 w-4 shrink-0 text-primary sm:hidden" />
	</a>
{/if}
