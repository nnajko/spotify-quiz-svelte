<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { trackFunnel } from '$lib/analytics';
	import { registerUrl } from '$lib/utils/redirect';
	import { Button } from '$lib/components/ui/button';
	import { Sparkles } from '@lucide/svelte';
	import FeedbackLink from '$lib/components/app/FeedbackLink.svelte';

	/** "Gör ett eget quiz" after a round (solo results, host summary): one line and a link to /skapa. */
	interface Props {
		source: 'solo' | 'host';
		class?: string;
	}

	let { source, class: className = '' }: Props = $props();

	const href = $derived(auth.isAuthenticated ? '/skapa' : `${registerUrl('/skapa')}&ref=${source}`);
</script>

<section class="flex flex-col items-center gap-4 rounded-2xl border border-primary/40 bg-primary/5 p-5 text-center sm:flex-row sm:text-left {className}">
	<span class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary" aria-hidden="true">
		<Sparkles class="size-6" />
	</span>
	<div class="min-w-0 flex-1">
		<p class="font-bold">{$t('createOwn.title')}</p>
		<p class="text-sm text-muted-foreground">{$t('createOwn.body')}</p>
	</div>
	<Button {href} class="shrink-0" onclick={() => trackFunnel('guest_cta_click', { source, target: auth.isAuthenticated ? 'create' : 'register' })}>
		{$t('createOwn.button')}
	</Button>
</section>
<div class="mt-2 flex justify-center">
	<FeedbackLink source={source === 'host' ? 'host' : 'results'} />
</div>
