<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { credits } from '$lib/stores/credits.svelte';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import CreateOptions from '$lib/components/play/CreateOptions.svelte';
	import { SEO } from '$lib/components/seo';
	import { Button } from '$lib/components/ui/button';
	import { Coins, Play } from '@lucide/svelte';
</script>

<SEO title={$t('createHub.seo.title')} description={$t('createHub.seo.description')} url="/skapa" />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="container max-w-3xl flex-1 py-8 md:py-12">
		<h1 class="mb-2 text-3xl font-extrabold tracking-tight md:text-4xl">{$t('createHub.title')}</h1>
		<p class="mb-6 text-lg text-muted-foreground">{$t('createHub.subtitle')}</p>

		{#if auth.isAuthenticated}
			<a
				href="/credits"
				class="mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors hover:border-primary"
			>
				<Coins class="size-4 text-amber-500" aria-hidden="true" />
				{$t('createHub.credits', { values: { count: credits.available } })}
			</a>
		{/if}

		<CreateOptions />

		<div class="mt-10 flex flex-col items-center gap-3 rounded-2xl bg-muted/50 p-6 text-center">
			<p class="text-muted-foreground">{$t('createHub.playInstead')}</p>
			<Button href="/spela" variant="outline" class="gap-2">
				<Play class="size-4" aria-hidden="true" />
				{$t('createHub.playButton')}
			</Button>
		</div>
	</main>

	<Footer />
</div>
