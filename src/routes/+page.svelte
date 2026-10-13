<script lang="ts">
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as Accordion from '$lib/components/ui/accordion';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Music, Sparkles, Share2, Play, UserPlus, ListMusic, Wand, Image, CalendarDays } from '@lucide/svelte';
	import type { PublicQuizSummary } from '$lib/types/api';
	import { SEO, JsonLd } from '$lib/components/seo';

	// Server-loaded initial data (SSR renders quizzes immediately)
	let { data } = $props();

	// WebApplication structured data for SEO
	const webAppSchema = {
		'@type': 'WebApplication',
		name: 'Quizlas',
		applicationCategory: 'GameApplication',
		operatingSystem: 'Web',
		description: 'Skapa gratis musikquiz från publika Spotify-spellistor med AI-genererade frågor',
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'SEK'
		},
		featureList: [
			'Skapa quiz från valfri publik Spotify-spellista',
			'AI-genererade quizfrågor',
			'30-sekunders låtsmakprover under spel',
			'Multiplayer quizvärdskap',
			'Dela quiz med vänner',
			'Gratis musikquiz'
		]
	};

	// FAQ structured data for SEO (Google rich snippets)
	// Using hardcoded Swedish values since this is the primary language
	const faqSchema = {
		'@type': 'FAQPage',
		mainEntity: [
			{
				'@type': 'Question',
				name: 'Vad är Quizlas?',
				acceptedAnswer: {
					'@type': 'Answer',
					text: 'Quizlas är en gratis tjänst för att skapa musikquiz från publika Spotify-spellistor. AI genererar automatiskt frågor om artister, album och låttexter — perfekt för quizkvällar och fester.'
				}
			},
			{
				'@type': 'Question',
				name: 'Är det gratis att använda Quizlas?',
				acceptedAnswer: {
					'@type': 'Answer',
					text: 'Ja, det är helt gratis att komma igång! Du får krediter när du registrerar dig som du kan använda för att generera musikquiz från valfri publik Spotify-spellista.'
				}
			},
			{
				'@type': 'Question',
				name: 'Behöver jag ett Spotify-konto?',
				acceptedAnswer: {
					'@type': 'Answer',
					text: 'Nej, du behöver inget Spotify-konto alls för att använda Quizlas. Quizlas spelar 30-sekunders låtsmakprover direkt på sajten, och varje låt har en länk så att du kan öppna den i Spotify om du vill lyssna på hela.'
				}
			},
			{
				'@type': 'Question',
				name: 'Hur fungerar musikquizet?',
				acceptedAnswer: {
					'@type': 'Answer',
					text: 'Du klistrar in en länk till en publik Spotify-spellista, och vår AI skapar automatiskt frågor om låtarna. Sedan kan du spela själv eller vara värd för en quizkväll med vänner.'
				}
			},
			{
				'@type': 'Question',
				name: 'Kan jag spela utan att skapa konto?',
				acceptedAnswer: {
					'@type': 'Answer',
					text: 'Ja! Du kan spela alla publika musikquiz helt gratis utan att skapa ett konto. Utforska våra quiz och börja spela direkt.'
				}
			},
			{
				'@type': 'Question',
				name: 'Kan jag dela mitt quiz med andra?',
				acceptedAnswer: {
					'@type': 'Answer',
					text: 'Absolut! Du kan dela ditt musikquiz med en enkel länk. Dina vänner behöver inget konto för att spela — perfekt för quizkvällar och fester.'
				}
			}
		]
	};

	// Derived from server data (quizzes are SSR-rendered, no client-side waterfall)
	let quizzes = $derived(data.quizzes);
</script>

<SEO
	title={$t('landing.pageTitle')}
	description={$t('seo.landing.description')}
	url="/"
/>
<JsonLd schema={webAppSchema} />
<JsonLd schema={faqSchema} />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<!-- Hero Section -->
		<section class="hero-glow container flex flex-col items-center justify-center gap-6 pb-8 pt-16 md:pt-24 lg:pt-32">
			<div
				class="mx-auto flex max-w-[980px] flex-col items-center gap-4 text-center"
			>
				<picture>
					<source srcset="/logo.webp" type="image/webp" />
					<img src="/logo.png" alt={$t('common.brand')} class="w-64 md:w-80 h-auto mb-4" width="570" height="184" fetchpriority="high" />
				</picture>
				<h1 class="text-3xl font-bold leading-tight tracking-tighter md:text-5xl lg:text-6xl">
					{$t('landing.hero.titleStart')}
					<span class="text-primary">{$t('landing.hero.titleHighlight')}</span>
				</h1>
				<p class="max-w-[700px] text-lg text-muted-foreground md:text-xl">
					{$t('landing.hero.description')}
				</p>
			</div>
			{#if auth.isAuthenticated}
				<div class="flex flex-col gap-4 sm:flex-row">
					<Button size="lg" href="/dashboard">{$t('landing.hero.ctaDashboard')}</Button>
				</div>
			{:else if quizzes.length > 0}
				<div class="w-full max-w-3xl">
					<div class="grid gap-4 sm:grid-cols-3">
						{#each quizzes.slice(0, 3) as quiz (quiz.id)}
							<a
								href="/quiz/{quiz.id}"
								class="group flex flex-col rounded-xl border bg-card text-left shadow-sm transition-colors hover:border-primary hover:bg-primary/5 overflow-hidden"
							>
							<!-- Cover Image Thumbnail -->
							<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
								{#if quiz.coverImageThumbUrl}
									<img
										src={quiz.coverImageThumbUrl}
										alt=""
										width="400"
										height="225"
										class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
										loading="lazy"
									/>
									{#if quiz.coverImageAuthor && quiz.coverImageAuthorUrl}
										<div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-1.5">
											<p class="text-[10px] text-white/80">
												{$t('common.photoBy')}
												<button
													type="button"
													onclick={(e) => { e.preventDefault(); e.stopPropagation(); window.open(`${quiz.coverImageAuthorUrl}?utm_source=quizlas&utm_medium=referral`, '_blank', 'noopener,noreferrer'); }}
													class="underline hover:text-white cursor-pointer"
												>
													{quiz.coverImageAuthor}
												</button>
												{$t('common.onUnsplash')}
											</p>
										</div>
									{/if}
								{:else}
									<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
										<Music class="h-8 w-8 text-muted-foreground/50" />
									</div>
								{/if}
							</div>
								<div class="flex flex-col gap-2 p-4">
									<h3 class="font-semibold leading-tight line-clamp-1 group-hover:text-primary">
										{quiz.title}
									</h3>
									<p class="text-xs text-muted-foreground line-clamp-1">
										{quiz.description}
									</p>
									<div class="mt-auto flex items-center justify-between">
										<span class="text-xs text-muted-foreground">
											{$t('landing.publicQuizzes.questions', { values: { count: quiz.questionCount } })}
										</span>
										<Play class="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
									</div>
								</div>
							</a>
						{/each}
					</div>
					<div class="mt-4 flex flex-wrap justify-center gap-3">
						<Button href="/register">{$t('landing.hero.ctaGetStarted')}</Button>
						<Button variant="outline" href="/explore">
							{$t('landing.hero.exploreAll')}
						</Button>
					</div>
				</div>
			{:else}
				<div class="flex flex-col gap-3 sm:flex-row">
					<Button size="lg" href="/register">{$t('landing.hero.ctaGetStarted')}</Button>
					<Button size="lg" variant="outline" href="/daily" class="gap-2">
						<CalendarDays class="h-4 w-4" aria-hidden="true" />
						{$t('ux.landing.tryDaily')}
					</Button>
				</div>
			{/if}
		</section>

		<!-- Daily challenge call-to-action -->
		<section class="container pb-4" aria-labelledby="daily-cta-title">
			<a
				href="/daily"
				class="group mx-auto flex max-w-3xl flex-col items-center gap-4 rounded-xl border bg-card p-6 text-center shadow-sm transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:text-left"
			>
				<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10">
					<CalendarDays class="h-6 w-6 text-primary" aria-hidden="true" />
				</div>
				<div class="flex-1">
					<p class="text-xs font-semibold uppercase tracking-wide text-primary">{$t('daily.landing.badge')}</p>
					<h2 id="daily-cta-title" class="text-lg font-bold">{$t('daily.landing.title')}</h2>
					<p class="text-sm text-muted-foreground">{$t('daily.landing.description')}</p>
				</div>
				<span class="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground group-hover:bg-primary/90">
					{$t('daily.landing.cta')}
				</span>
			</a>
		</section>

		<!-- Product demo: a static mock of a question, so visitors see what a quiz looks like -->
		<section class="container py-12 md:py-16" aria-labelledby="demo-title">
			<div class="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
				<div class="space-y-4">
					<h2 id="demo-title" class="text-2xl font-bold tracking-tight md:text-3xl">{$t('ux.landing.demoTitle')}</h2>
					<p class="text-muted-foreground">{$t('ux.landing.demoDescription')}</p>
					<ul class="space-y-2 text-sm">
						{#each ['demoPoint1', 'demoPoint2', 'demoPoint3'] as key (key)}
							<li class="flex items-start gap-2">
								<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"></span>
								{$t(`ux.landing.${key}`)}
							</li>
						{/each}
					</ul>
				</div>
				<figure class="relative">
					<div class="absolute -inset-4 -z-10 rounded-3xl bg-primary/10 blur-2xl" aria-hidden="true"></div>
					<div class="rounded-2xl border bg-card p-5 shadow-lg" aria-hidden="true">
						<div class="mb-4 flex items-center justify-between text-xs text-muted-foreground">
							<span class="rounded-full border px-2 py-0.5">{$t('ux.landing.demoSection')}</span>
							<span>{$t('ux.landing.demoProgress')}</span>
						</div>
						<div class="mb-4 flex items-center gap-3 rounded-xl bg-muted/60 p-3">
							<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
								<Play class="h-5 w-5 translate-x-px" />
							</span>
							<div class="flex-1 space-y-1.5">
								<div class="h-1.5 overflow-hidden rounded-full bg-background">
									<div class="h-full w-2/5 rounded-full bg-primary"></div>
								</div>
								<p class="text-right text-[11px] tabular-nums text-muted-foreground">0:12/0:30</p>
							</div>
						</div>
						<p class="mb-1 text-sm font-medium">{$t('ux.landing.demoArtistLabel')}</p>
						<div class="mb-3 h-10 rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">
							{$t('ux.landing.demoArtistValue')}
						</div>
						<p class="mb-1 text-sm font-medium">{$t('ux.landing.demoQuestion')}</p>
						<div class="mb-4 h-10 rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">
							{$t('ux.landing.demoAnswerPlaceholder')}
						</div>
						<div class="flex h-10 items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground">
							{$t('play.game.submitAnswer')}
						</div>
					</div>
					<figcaption class="mt-4 text-center text-xs text-muted-foreground">{$t('ux.landing.demoCaption')}</figcaption>
				</figure>
			</div>
		</section>

		<!-- Features Section -->
		<section class="container py-16 md:py-24">
			<div class="mx-auto grid max-w-5xl gap-8 md:grid-cols-3">
				<div class="flex flex-col items-center gap-4 text-center">
					<div class="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
						<Music class="h-6 w-6 text-primary" />
					</div>
					<h3 class="text-xl font-bold">{$t('landing.features.spotify.title')}</h3>
					<p class="text-muted-foreground">
						{$t('landing.features.spotify.description')}
					</p>
				</div>
				<div class="flex flex-col items-center gap-4 text-center">
					<div class="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
						<Sparkles class="h-6 w-6 text-primary" />
					</div>
					<h3 class="text-xl font-bold">{$t('landing.features.ai.title')}</h3>
					<p class="text-muted-foreground">
						{$t('landing.features.ai.description')}
					</p>
				</div>
				<div class="flex flex-col items-center gap-4 text-center">
					<div class="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
						<Share2 class="h-6 w-6 text-primary" />
					</div>
					<h3 class="text-xl font-bold">{$t('landing.features.sharing.title')}</h3>
					<p class="text-muted-foreground">
						{$t('landing.features.sharing.description')}
					</p>
				</div>
			</div>
		</section>

		<!-- How It Works Section -->
		<section class="border-t bg-muted/30">
			<div class="container py-16 md:py-24">
				<div class="mx-auto max-w-5xl">
					<div class="mb-12 text-center">
						<h2 class="text-2xl font-bold tracking-tight md:text-3xl">
							{$t('landing.howItWorks.title')}
						</h2>
						<p class="mt-2 text-muted-foreground">
							{$t('landing.howItWorks.description')}
						</p>
					</div>

					<div class="relative mx-auto grid max-w-4xl gap-8 md:grid-cols-3 md:gap-12">
						<!-- Connecting line (desktop only) -->
						<div class="absolute top-10 left-[calc(16.67%+24px)] right-[calc(16.67%+24px)] hidden h-0.5 bg-border md:block"></div>

						<!-- Step 1 -->
						<div class="flex flex-col items-center gap-4 text-center">
							<div class="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-primary bg-background">
								<span class="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">1</span>
								<UserPlus class="h-8 w-8 text-primary" />
							</div>
							<h3 class="text-lg font-bold">{$t('landing.howItWorks.steps.signup.title')}</h3>
							<p class="text-sm text-muted-foreground leading-relaxed">
								{$t('landing.howItWorks.steps.signup.description')}
							</p>
						</div>

						<!-- Step 2 -->
						<div class="flex flex-col items-center gap-4 text-center">
							<div class="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-primary bg-background">
								<span class="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">2</span>
								<ListMusic class="h-8 w-8 text-primary" />
							</div>
							<h3 class="text-lg font-bold">{$t('landing.howItWorks.steps.import.title')}</h3>
							<p class="text-sm text-muted-foreground leading-relaxed">
								{$t('landing.howItWorks.steps.import.description')}
							</p>
						</div>

						<!-- Step 3 -->
						<div class="flex flex-col items-center gap-4 text-center">
							<div class="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-primary bg-background">
								<span class="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">3</span>
								<Wand class="h-8 w-8 text-primary" />
							</div>
							<h3 class="text-lg font-bold">{$t('landing.howItWorks.steps.generate.title')}</h3>
							<p class="text-sm text-muted-foreground leading-relaxed">
								{$t('landing.howItWorks.steps.generate.description')}
							</p>
						</div>
					</div>

					{#if !auth.isAuthenticated}
						<div class="mt-12 flex justify-center">
							<Button size="lg" href="/register">{$t('landing.howItWorks.cta')}</Button>
						</div>
					{/if}
				</div>
			</div>
		</section>

		<!-- Search-intent section: plain internal links to the free ways to play -->
		<section class="border-t" aria-labelledby="for-everyone-title">
			<div class="container py-16 md:py-20">
				<div class="mx-auto max-w-3xl text-center">
					<h2 id="for-everyone-title" class="mb-4 text-2xl font-bold tracking-tight md:text-3xl">
						{$t('ux.landing.forEveryoneTitle')}
					</h2>
					<p class="mb-8 text-muted-foreground">{$t('ux.landing.forEveryoneBody')}</p>
					<div class="grid gap-4 text-left sm:grid-cols-2">
						<a
							href="/explore"
							class="rounded-xl border p-5 transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<p class="font-semibold">{$t('ux.landing.exploreLinkTitle')}</p>
							<p class="mt-1 text-sm text-muted-foreground">{$t('ux.landing.exploreLinkBody')}</p>
						</a>
						<a
							href="/daily"
							class="rounded-xl border p-5 transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<p class="font-semibold">{$t('ux.landing.dailyLinkTitle')}</p>
							<p class="mt-1 text-sm text-muted-foreground">{$t('ux.landing.dailyLinkBody')}</p>
						</a>
					</div>
				</div>
			</div>
		</section>

		<!-- Business offer: lead into /foretag -->
		<section class="border-t bg-muted/30" aria-labelledby="business-title">
			<div class="container py-16 md:py-20">
				<div class="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
					<h2 id="business-title" class="text-2xl font-bold tracking-tight md:text-3xl">{$t('business.landing.title')}</h2>
					<p class="text-muted-foreground">{$t('business.landing.body')}</p>
					<Button href="/foretag" size="lg">{$t('business.landing.cta')}</Button>
				</div>
			</div>
		</section>

		<!-- FAQ Section -->
		<section class="border-t">
			<div class="container py-16 md:py-24">
				<div class="mx-auto max-w-3xl">
					<h2 class="mb-10 text-center text-2xl font-bold tracking-tight md:text-3xl">
						{$t('landing.faq.title')}
					</h2>
					<!-- hiddenUntilFound keeps closed answers in the DOM: crawlable and find-in-page searchable. -->
					<Accordion.Root type="multiple" class="border-y">
						{#each { length: 6 } as _, i}
							<Accordion.Item value="faq-{i}">
								<Accordion.Trigger class="items-center py-4 text-base font-semibold md:text-lg">
									{$t(`landing.faq.items.${i}.question`)}
								</Accordion.Trigger>
								<Accordion.Content hiddenUntilFound class="pb-4">
									<p class="text-base text-muted-foreground leading-relaxed">
										{$t(`landing.faq.items.${i}.answer`)}
									</p>
								</Accordion.Content>
							</Accordion.Item>
						{/each}
					</Accordion.Root>
				</div>
			</div>
		</section>

		<!-- CTA Section -->
		<section class="border-t bg-muted/50">
			<div class="container flex flex-col items-center gap-6 py-16 md:py-24">
				<h2 class="text-2xl font-bold tracking-tight md:text-3xl">
					{$t('landing.cta.title')}
				</h2>
				<p class="text-muted-foreground">
					{$t('landing.cta.description')}
				</p>
				{#if !auth.isAuthenticated}
					<Button size="lg" href="/register">{$t('landing.cta.button')}</Button>
				{/if}
			</div>
		</section>
	</main>

	<Footer />
</div>
