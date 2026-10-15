<script lang="ts">
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { trackFunnel } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import * as Accordion from '$lib/components/ui/accordion';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import DemoQuiz from '$lib/components/app/DemoQuiz.svelte';
	import IntentDoors from '$lib/components/app/IntentDoors.svelte';
	import SeasonPromo from '$lib/components/app/SeasonPromo.svelte';
	import { ListMusic, Wand, PartyPopper } from '@lucide/svelte';
	import { SEO, JsonLd } from '$lib/components/seo';

	// Server-loaded: the demo quiz (null when no published quiz has enough previews)
	let { data } = $props();

	const FAQ_COUNT = 8;
	const createHref = $derived(auth.isAuthenticated ? '/quizzes/new' : '/register');

	const webAppSchema = {
		'@type': 'WebApplication',
		name: 'Quizlas',
		url: 'https://www.quizlas.se',
		applicationCategory: 'GameApplication',
		operatingSystem: 'Web',
		inLanguage: 'sv',
		description:
			'Skapa musikquiz och låtquiz från publika Spotify-spellistor. Kör quizkväll där alla svarar i mobilen, eller spela musikquiz själv.',
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'SEK'
		},
		featureList: [
			'Spela musikquiz själv – färdiga quiz, dagens quiz och snabbspel',
			'Quizkväll och pubquiz där alla svarar i mobilen',
			'Skapa låtquiz från valfri publik Spotify-spellista',
			'AI-genererade quizfrågor',
			'30-sekunders låtsmakprover',
			'Styr quizet från mobilen',
			'Dela quiz med en länk'
		]
	};

	// FAQ rich results, built from the same texts as the visible FAQ so the two stay in sync.
	const faqSchema = $derived({
		'@type': 'FAQPage',
		mainEntity: Array.from({ length: FAQ_COUNT }, (_, i) => ({
			'@type': 'Question',
			name: $t(`landing.faq.items.${i}.question`),
			acceptedAnswer: { '@type': 'Answer', text: $t(`landing.faq.items.${i}.answer`) }
		}))
	});

	const stepIcons = [ListMusic, Wand, PartyPopper];

	onMount(() => trackFunnel('landing_view', { has_demo: !!data.demo }));
</script>

<SEO title={$t('landing.pageTitle')} description={$t('home.seoDescription')} url="/" />
<JsonLd schema={webAppSchema} />
<JsonLd schema={faqSchema} />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<!-- Hero: the promise, plus a playable demo beside it on desktop -->
		<section class="hero-glow container pb-12 pt-10 md:pt-16 lg:pt-20">
			<div
				class="mx-auto grid items-center gap-10 {data.demo
					? 'max-w-6xl lg:grid-cols-[1.1fr_1fr] lg:gap-14'
					: 'max-w-3xl text-center'}"
			>
				<div class="flex flex-col gap-5 {data.demo ? 'items-center text-center lg:items-start lg:text-left' : 'items-center'}">
					<picture>
						<source srcset="/logo.webp" type="image/webp" />
						<img
							src="/logo.png"
							alt={$t('common.brand')}
							class="h-auto w-52 md:w-64"
							width="570"
							height="184"
							fetchpriority="high"
						/>
					</picture>
					<h1 class="text-3xl font-bold leading-tight tracking-tighter md:text-5xl">
						{$t('landing.hero.titleStart')}
						<span class="text-primary">{$t('landing.hero.titleHighlight')}</span>
					</h1>
					<p class="max-w-[620px] text-lg text-muted-foreground">
						{$t('landing.hero.description')}
					</p>
					<div class="flex flex-col gap-3 sm:flex-row">
						{#if auth.isAuthenticated}
							<Button size="lg" href="/quizzes/new">{$t('home.hero.ctaCreateSignedIn')}</Button>
						{:else}
							<Button size="lg" href="/register">{$t('home.hero.ctaCreate')}</Button>
						{/if}
						<Button size="lg" variant="outline" href="/explore">{$t('home.hero.ctaPlay')}</Button>
					</div>
					{#if !auth.isAuthenticated}
						<p class="text-sm text-muted-foreground">{$t('home.hero.freeNote')}</p>
					{/if}
					{#if data.activeSeason}
						<SeasonPromo slug={data.activeSeason.slug} year={data.activeSeason.year} class="w-full max-w-md" />
					{/if}
				</div>

				{#if data.demo}
					<div class="mx-auto w-full max-w-md lg:max-w-none">
						<DemoQuiz demo={data.demo} />
					</div>
				{/if}
			</div>
		</section>

		<!-- Three doors: play solo, create from a playlist, run a quiz night -->
		<section class="border-t bg-muted/30" aria-labelledby="doors-title">
			<div class="container py-14 md:py-20">
				<div class="mx-auto max-w-6xl">
					<div class="mb-8 text-center">
						<h2 id="doors-title" class="text-2xl font-bold tracking-tight md:text-3xl">{$t('home.doors.title')}</h2>
						<p class="mt-2 text-muted-foreground">{$t('home.doors.description')}</p>
					</div>
					<IntentDoors {createHref} />
				</div>
			</div>
		</section>

		<!-- How it works, in three steps -->
		<section class="border-t" aria-labelledby="steps-title">
			<div class="container py-14 md:py-20">
				<div class="mx-auto max-w-5xl">
					<h2 id="steps-title" class="mb-10 text-center text-2xl font-bold tracking-tight md:text-3xl">
						{$t('home.steps.title')}
					</h2>
					<ol class="grid gap-8 md:grid-cols-3">
						{#each stepIcons as Icon, i (i)}
							<li class="flex flex-col items-center gap-3 text-center">
								<div class="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary bg-background">
									<span
										class="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
									>
										{i + 1}
									</span>
									<Icon class="h-7 w-7 text-primary" aria-hidden="true" />
								</div>
								<h3 class="text-lg font-bold">{$t(`home.steps.items.${i}.title`)}</h3>
								<p class="text-sm leading-relaxed text-muted-foreground">{$t(`home.steps.items.${i}.description`)}</p>
							</li>
						{/each}
					</ol>
					{#if !auth.isAuthenticated}
						<div class="mt-10 flex justify-center">
							<Button size="lg" href="/register">{$t('home.hero.ctaCreate')}</Button>
						</div>
					{/if}
				</div>
			</div>
		</section>

		<!-- FAQ -->
		<section class="border-t bg-muted/30" aria-labelledby="faq-title">
			<div class="container py-14 md:py-20">
				<div class="mx-auto max-w-3xl">
					<h2 id="faq-title" class="mb-8 text-center text-2xl font-bold tracking-tight md:text-3xl">
						{$t('landing.faq.title')}
					</h2>
					<!-- hiddenUntilFound keeps closed answers in the DOM: crawlable and find-in-page searchable. -->
					<Accordion.Root type="multiple" class="border-y">
						{#each { length: FAQ_COUNT } as _, i (i)}
							<Accordion.Item value="faq-{i}">
								<Accordion.Trigger class="items-center py-4 text-base font-semibold md:text-lg">
									{$t(`landing.faq.items.${i}.question`)}
								</Accordion.Trigger>
								<Accordion.Content hiddenUntilFound class="pb-4">
									<p class="text-base leading-relaxed text-muted-foreground">
										{$t(`landing.faq.items.${i}.answer`)}
									</p>
								</Accordion.Content>
							</Accordion.Item>
						{/each}
					</Accordion.Root>
				</div>
			</div>
		</section>

		<!-- One row of links to the rest of the site -->
		<nav class="border-t" aria-label={$t('home.links.label')}>
			<ul class="container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 py-8 text-sm font-medium">
				<li><a href="/daily" class="text-primary hover:underline">{$t('home.links.daily')}</a></li>
				<li><a href="/explore" class="text-primary hover:underline">{$t('home.links.explore')}</a></li>
				<li><a href="/guide" class="text-primary hover:underline">{$t('home.links.guide')}</a></li>
				<li><a href="/foretag" class="text-primary hover:underline">{$t('home.links.business')}</a></li>
			</ul>
		</nav>
	</main>

	<Footer />
</div>
