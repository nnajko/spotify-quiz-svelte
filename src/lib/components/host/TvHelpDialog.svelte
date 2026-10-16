<script lang="ts">
	import { t } from '$lib/i18n';
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import * as Accordion from '$lib/components/ui/accordion';
	import { Badge } from '$lib/components/ui/badge';
	import { Tv, Cast, Airplay, Cable, KeyRound } from '@lucide/svelte';

	/**
	 * "Hur visar jag på TV:n?" – the ways to get the host screen onto a TV, with the one that fits
	 * this device marked. The code method (quizlas.se/tv) works on any smart TV or computer.
	 */
	interface Props {
		open: boolean;
	}

	let { open = $bindable() }: Props = $props();

	type Method = 'code' | 'cast' | 'airplay' | 'hdmi';

	/** The second-best method for this device (the code method is always shown first). */
	const deviceMethod = $derived.by<Method>(() => {
		if (typeof navigator === 'undefined') return 'hdmi';
		const ua = navigator.userAgent;
		if (/iPhone|iPad|Macintosh/.test(ua)) return 'airplay';
		if (/Chrome\//.test(ua) && !/Mobile|Edg\//.test(ua)) return 'cast';
		return 'hdmi';
	});

	const icons = { code: KeyRound, cast: Cast, airplay: Airplay, hdmi: Cable };
	const methods: Method[] = ['code', 'cast', 'airplay', 'hdmi'];
	let expanded = $state<string>('code');
</script>

<ResponsiveDialog bind:open title={$t('tvHelp.title')} description={$t('tvHelp.description')} class="sm:max-w-lg">
	{#snippet titleIcon()}<Tv class="size-5 text-primary" aria-hidden="true" />{/snippet}
	<div class="max-h-[70dvh] overflow-y-auto px-4 pb-4 sm:px-0 sm:pb-0">
		<Accordion.Root type="single" bind:value={expanded} class="rounded-lg border">
			{#each methods as method (method)}
				{@const Icon = icons[method]}
				<Accordion.Item value={method} class="px-3 last:border-b-0">
					<Accordion.Trigger class="gap-3 hover:no-underline">
						<span class="flex min-w-0 flex-1 items-center gap-3 text-left">
							<Icon class="size-5 shrink-0 text-primary" aria-hidden="true" />
							<span class="min-w-0">
								<span class="block font-semibold">{$t(`tvHelp.methods.${method}.title`)}</span>
								<span class="block text-sm font-normal text-muted-foreground">{$t(`tvHelp.methods.${method}.needs`)}</span>
							</span>
							{#if method === 'code'}
								<Badge class="ml-auto shrink-0">{$t('tvHelp.easiest')}</Badge>
							{:else if method === deviceMethod}
								<Badge variant="secondary" class="ml-auto shrink-0">{$t('tvHelp.fitsDevice')}</Badge>
							{/if}
						</span>
					</Accordion.Trigger>
					<Accordion.Content>
						<ol class="ml-8 list-decimal space-y-1.5 pb-1 text-sm text-muted-foreground">
							{#each [1, 2, 3] as step (step)}
								<li>{$t(`tvHelp.methods.${method}.step${step}`)}</li>
							{/each}
						</ol>
					</Accordion.Content>
				</Accordion.Item>
			{/each}
		</Accordion.Root>
		<p class="mt-3 text-sm text-muted-foreground">{$t('tvHelp.soundTip')}</p>
	</div>
</ResponsiveDialog>
