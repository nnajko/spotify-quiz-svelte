<script lang="ts">
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Music, Sparkles, Share2, Play, UserPlus, ListMusic, Wand, Image } from '@lucide/svelte';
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

	<main class="flex-1">
		<!-- Hero Section -->
		<section class="container flex flex-col items-center justify-center gap-6 pb-8 pt-16 md:pt-24 lg:pt-32">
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
										alt={quiz.title}
										class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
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
					<div class="mt-4 flex justify-center">
						<Button variant="outline" href="/explore">
							{$t('landing.hero.exploreAll')}
						</Button>
					</div>
				</div>
			{:else}
				<Button size="lg" href="/register">{$t('landing.hero.ctaGetStarted')}</Button>
			{/if}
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

		<!-- FAQ Section -->
		<section class="border-t">
			<div class="container py-16 md:py-24">
				<div class="mx-auto max-w-3xl">
					<h2 class="mb-10 text-center text-2xl font-bold tracking-tight md:text-3xl">
						{$t('landing.faq.title')}
					</h2>
					<div class="space-y-8">
						{#each { length: 6 } as _, i}
							<div>
								<h3 class="text-lg font-semibold">
									{$t(`landing.faq.items.${i}.question`)}
								</h3>
								<p class="mt-2 text-muted-foreground leading-relaxed">
									{$t(`landing.faq.items.${i}.answer`)}
								</p>
							</div>
						{/each}
					</div>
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
