<script lang="ts">
	import FeedbackLink from '$lib/components/app/FeedbackLink.svelte';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { trackFunnel } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Sparkles, ListMusic, Wand2, Smartphone } from '@lucide/svelte';

	/** Turns a quiz-night guest into a creator: "make your own quiz from your playlist". */
	interface Props {
		source: 'live' | 'share';
	}

	let { source }: Props = $props();

	// Signed in: the create hub (/skapa) with all three ways to make a quiz. Signed out: sign up first, then back there.
	const href = $derived(
		auth.isAuthenticated ? '/skapa' : `/register?ref=${source}&redirectTo=${encodeURIComponent('/skapa')}`
	);
</script>

<section class="rounded-2xl border-2 border-primary/40 bg-primary/5 p-5" aria-labelledby="creator-cta-title">
	<p class="text-sm font-semibold uppercase tracking-wide text-primary">{$t('guestEnd.cta.eyebrow')}</p>
	<h2 id="creator-cta-title" class="mt-1 text-2xl font-bold leading-tight">{$t('guestEnd.cta.title')}</h2>
	<p class="mt-2 text-muted-foreground">{$t('guestEnd.cta.body')}</p>
	<ul class="mt-4 flex justify-between gap-2 text-primary" aria-hidden="true">
		<li class="flex size-11 items-center justify-center rounded-full bg-primary/10"><ListMusic class="size-5" /></li>
		<li class="h-px flex-1 self-center bg-primary/30"></li>
		<li class="flex size-11 items-center justify-center rounded-full bg-primary/10"><Wand2 class="size-5" /></li>
		<li class="h-px flex-1 self-center bg-primary/30"></li>
		<li class="flex size-11 items-center justify-center rounded-full bg-primary/10"><Smartphone class="size-5" /></li>
	</ul>
	<Button
		{href}
		size="lg"
		class="mt-5 h-14 w-full gap-2 text-lg"
		onclick={() => trackFunnel('guest_cta_click', { source, target: auth.isAuthenticated ? 'create' : 'register' })}
	>
		<Sparkles class="size-5" aria-hidden="true" />
		{$t('guestEnd.cta.button')}
	</Button>
	{#if !auth.isAuthenticated}
		<p class="mt-2 text-center text-sm text-muted-foreground">{$t('guestEnd.cta.free')}</p>
	{/if}
</section>
<div class="mt-2 flex justify-center">
	<FeedbackLink source="player" />
</div>
