<script lang="ts">
	import { page } from '$app/stores';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO } from '$lib/components/seo';
	import { Disc3, Home, Compass } from '@lucide/svelte';

	const is404 = $derived($page.status === 404);
</script>

<SEO
	title={is404 ? $t('error.pageTitle') : $t('error.generic.pageTitle')}
	description={is404 ? $t('error.description') : $t('error.generic.description')}
	noindex={true}
/>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main class="flex flex-1 items-center justify-center">
		<div class="container flex flex-col items-center gap-6 py-16 text-center md:py-24">
			<!-- Vinyl record icon with spin animation -->
			<div class="relative">
				<span class="absolute inset-0 flex items-center justify-center text-[8rem] font-bold leading-none text-muted-foreground/10 select-none md:text-[12rem]">
					{$page.status}
				</span>
				<Disc3 class="relative h-32 w-32 animate-[spin_4s_linear_infinite] text-muted-foreground/40 md:h-44 md:w-44" />
			</div>

			<!-- Heading and description -->
			<div class="flex max-w-md flex-col gap-3">
				<h1 class="text-2xl font-bold tracking-tight md:text-3xl">
					{is404 ? $t('error.heading') : $t('error.generic.heading')}
				</h1>
				<p class="text-muted-foreground leading-relaxed">
					{is404 ? $t('error.description') : $t('error.generic.description')}
				</p>
			</div>

			<!-- Action buttons -->
			<div class="flex flex-col gap-3 sm:flex-row">
				<Button href="/" size="lg">
					<Home class="mr-2 h-4 w-4" />
					{is404 ? $t('error.goHome') : $t('common.goHome')}
				</Button>
				{#if is404}
					<Button href="/explore" variant="outline" size="lg">
						<Compass class="mr-2 h-4 w-4" />
						{$t('error.explore')}
					</Button>
				{:else}
					<Button onclick={() => location.reload()} variant="outline" size="lg">
						{$t('common.tryAgain')}
					</Button>
				{/if}
			</div>
		</div>
	</main>

	<Footer />
</div>
