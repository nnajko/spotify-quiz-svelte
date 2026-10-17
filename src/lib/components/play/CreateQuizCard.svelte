<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { trackFunnel } from '$lib/analytics';
	import { registerUrl } from '$lib/utils/redirect';
	import { createTarget, type PlayType } from '$lib/utils/play-wizard';
	import { ChevronRight, Plus } from '@lucide/svelte';

	/**
	 * "Make your own" inside the play wizard's quiz list: first in the list, or as the suggestion when
	 * a search finds nothing (then it carries the search as the trivia topic). Styled like the quiz
	 * cards around it, but tinted and dashed so it doesn't read as a quiz to play.
	 */
	interface Props {
		type: PlayType;
		/** Playing together: shows the "make the night personal" hint. */
		group: boolean;
		source: 'list_card' | 'empty_search';
		/** The search that found nothing (empty-search variant). */
		query?: string;
	}

	let { type, group, source, query = '' }: Props = $props();

	const target = $derived(createTarget(type, source === 'empty_search' ? query : undefined));
	const href = $derived(auth.isAuthenticated ? target : registerUrl(target));

	const title = $derived.by(() => {
		if (source === 'empty_search') {
			return type === 'trivia' && query.trim()
				? $t('playWizard.create.emptyTrivia', { values: { query: query.trim() } })
				: $t('playWizard.create.emptyMusic');
		}
		return type === 'trivia' ? $t('playWizard.create.card.triviaTitle') : $t('playWizard.create.card.musicTitle');
	});

	const hint = $derived(
		source === 'empty_search'
			? $t('playWizard.create.emptyHint')
			: group
				? $t('playWizard.create.card.groupHint')
				: $t('playWizard.create.card.soloHint')
	);
</script>

<a
	{href}
	onclick={() => trackFunnel('play_create_cta', { source, kind: type, signedIn: auth.isAuthenticated })}
	class="group flex min-h-[5.25rem] items-center gap-3 rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 p-2.5 transition-colors hover:border-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
>
	<span class="flex size-16 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary" aria-hidden="true">
		<Plus class="size-7" />
	</span>
	<span class="min-w-0 flex-1">
		<span class="line-clamp-2 block font-semibold leading-snug text-foreground group-hover:text-primary">{title}</span>
		<span class="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
		{#if source === 'list_card'}
			<span class="mt-1 inline-block rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
				{$t('playWizard.create.card.price')}
			</span>
		{/if}
	</span>
	<ChevronRight class="size-5 shrink-0 text-primary" aria-hidden="true" />
</a>
