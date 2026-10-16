<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { t, locale } from '$lib/i18n';
	import { trackFunnel } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Accordion from '$lib/components/ui/accordion';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import DemoQuiz from '$lib/components/app/DemoQuiz.svelte';
	import LandingIllustration from '$lib/components/app/LandingIllustration.svelte';
	import { SEO, JsonLd } from '$lib/components/seo';
	import { getSeason } from '$lib/seasons';
	import { parsePlaylistId, isSpotifyOwnedPlaylist } from '$lib/utils/spotify-playlist';
	import { coverImage } from '$lib/utils/cover-image';
	import { ArrowRight, Lightbulb, ListMusic, Music, PartyPopper, Play } from '@lucide/svelte';

	// Server-loaded: the demo quiz (or null), the running season (or null) and the social-proof totals (or null)
	let { data } = $props();

	const FAQ_COUNT = 8;
	const STEPS = ['paste', 'join', 'win'] as const;
	/** "Tre sätt att spela": each card is one link. Party points back at the hero input. */
	const WAYS = [
		{ icon: PartyPopper, href: '#hero-playlist' },
		{ icon: ListMusic, href: '/quizzes/new' },
		{ icon: Lightbulb, href: '/quizzes/new?kind=trivia' }
	] as const;

	function focusHeroInput(event: MouseEvent) {
		const input = document.getElementById('hero-playlist');
		if (!input) return;
		event.preventDefault();
		input.scrollIntoView({ behavior: 'smooth', block: 'center' });
		input.focus({ preventScroll: true });
	}

	let playlistUrl = $state('');
	let hint = $state<'empty' | 'invalid' | 'spotifyOwned' | null>(null);

	const season = $derived(data.activeSeason ? getSeason(data.activeSeason.slug) : null);
	const numberFormat = $derived(new Intl.NumberFormat($locale === 'en' ? 'en' : 'sv-SE'));

	const webAppSchema = {
		'@type': 'WebApplication',
		name: 'Quizlas',
		url: 'https://www.quizlas.se',
		applicationCategory: 'GameApplication',
		operatingSystem: 'Web',
		inLanguage: 'sv',
		description:
			'Gör ett musikquiz av din Spotify-spellista. Kör quizkväll där alla svarar i mobilen och snabbast vinner, eller spela själv.',
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'SEK'
		},
		featureList: [
			'Musikquiz från valfri publik Spotify-spellista',
			'Quizkväll och pubquiz där alla svarar i mobilen',
			'Flervalsfrågor – snabbast rätt svar vinner',
			'Spela musikquiz själv – färdiga quiz och dagens quiz',
			'AI-skrivna frågor om låtarna och frågesport om valfritt ämne',
			'Styr quizet från mobilen'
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

	function onPlaylistInput() {
		// Only point out a Spotify-made playlist as soon as it's pasted; other problems wait for submit
		const id = parsePlaylistId(playlistUrl);
		hint = id && isSpotifyOwnedPlaylist(id) ? 'spotifyOwned' : null;
	}

	function startQuiz(event: SubmitEvent) {
		event.preventDefault();
		const id = parsePlaylistId(playlistUrl);
		trackFunnel('hero_submit', { has_playlist: !!id });
		if (!playlistUrl.trim()) {
			hint = 'empty';
			return;
		}
		if (!id) {
			hint = 'invalid';
			return;
		}
		if (isSpotifyOwnedPlaylist(id)) {
			hint = 'spotifyOwned';
			return;
		}
		hint = null;
		void goto(`/party?playlist=${encodeURIComponent(playlistUrl.trim())}`);
	}

	onMount(() => trackFunnel('landing_view', { has_demo: !!data.demo }));
</script>

<SEO title={$t('landing.pageTitle')} description={$t('home.seoDescription')} url="/" />
<JsonLd schema={webAppSchema} />
<JsonLd schema={faqSchema} />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<!-- Hero: one thing to do – paste a playlist and start -->
		<section class="hero-glow container pb-16 pt-10 md:pb-24 md:pt-16">
			<div class="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
				<div class="flex flex-col items-center text-center lg:items-start lg:text-left">
					{#if season && data.activeSeason}
						<a
							href="/{season.slug}"
							class="mb-5 inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
						>
							<season.icon class="h-4 w-4 text-primary" aria-hidden="true" />
							{$t('home.hero.season', { values: { name: $t(`seasons.${season.slug}.name`) } })}
							<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
						</a>
					{/if}

					<h1 class="text-4xl font-extrabold leading-[1.1] tracking-tight md:text-6xl">
						{$t('home.hero.titleStart')}
						<span class="text-primary">{$t('home.hero.titleHighlight')}</span>
					</h1>
					<p class="mt-5 max-w-xl text-lg text-muted-foreground md:text-xl">{$t('home.hero.subline')}</p>

					<form class="mt-8 w-full max-w-xl" onsubmit={startQuiz} novalidate>
						<label for="hero-playlist" class="sr-only">{$t('home.hero.inputLabel')}</label>
						<div class="flex flex-col gap-2 rounded-2xl border bg-background p-2 shadow-lg sm:flex-row">
							<Input
								id="hero-playlist"
								type="url"
								inputmode="url"
								autocomplete="off"
								spellcheck={false}
								placeholder={$t('home.hero.inputPlaceholder')}
								bind:value={playlistUrl}
								oninput={onPlaylistInput}
								aria-invalid={hint === 'invalid' || hint === 'empty' ? 'true' : undefined}
								aria-describedby="hero-hint"
								class="h-12 flex-1 border-0 bg-transparent text-base shadow-none focus-visible:ring-0"
							/>
							<Button type="submit" size="lg" class="h-12 gap-2 px-6 text-base">
								<Play class="h-4 w-4" aria-hidden="true" />
								{$t('home.hero.submit')}
							</Button>
						</div>
						<p id="hero-hint" class="mt-2 min-h-5 text-sm {hint ? 'text-destructive' : 'text-muted-foreground'}" aria-live="polite">
							{#if hint}
								{$t(`home.hero.hint.${hint}`)}
							{:else}
								{$t('home.hero.reassurance')}
							{/if}
						</p>
					</form>

					<!-- The other ways in, kept quiet so the playlist input stays the main action -->
					<p class="mt-3 text-sm text-muted-foreground">
						{$t('home.hero.altLead')}
						<a href="/explore" class="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">
							{$t('home.hero.altPlay')}</a
						>
						·
						<a href="/quizzes/new?kind=trivia" class="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">
							{$t('home.hero.altTrivia')}</a
						>
					</p>
				</div>

				<LandingIllustration kind="hero" class="w-full" />
			</div>
		</section>

		<!-- How it works: three steps, no buttons -->
		<section class="border-t bg-muted/30" aria-labelledby="steps-title">
			<div class="container py-14 md:py-20">
				<div class="mx-auto max-w-5xl">
					<h2 id="steps-title" class="mb-12 text-center text-2xl font-bold tracking-tight md:text-3xl">
						{$t('home.steps.title')}
					</h2>
					<ol class="grid gap-12 md:grid-cols-3 md:gap-8">
						{#each STEPS as step, i (step)}
							<li class="flex flex-col items-center gap-5 text-center">
								<div class="flex h-36 w-full items-center justify-center">
									<LandingIllustration kind={step} class="w-full" />
								</div>
								<div>
									<p class="mb-1 text-sm font-semibold text-primary">{i + 1}</p>
									<h3 class="text-lg font-bold">{$t(`home.steps.items.${i}.title`)}</h3>
									<p class="mt-1 text-sm leading-relaxed text-muted-foreground">{$t(`home.steps.items.${i}.description`)}</p>
								</div>
							</li>
						{/each}
					</ol>
					{#if data.proof}
						<p class="mt-14 text-center text-sm text-muted-foreground">
							{$t('home.proof', {
								values: {
									quizzes: numberFormat.format(data.proof.quizzesCreated),
									plays: numberFormat.format(data.proof.plays)
								}
							})}
						</p>
					{/if}
				</div>
			</div>
		</section>

		<!-- Ready-made quizzes: plain links to /quiz/{id}, also useful internal links for crawlers -->
		{#if data.popular}
			<section class="border-t" aria-labelledby="popular-title">
				<div class="container py-14 md:py-20">
					<div class="mx-auto max-w-5xl">
						<div class="mb-8 flex flex-col items-center gap-2 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
							<div>
								<h2 id="popular-title" class="text-2xl font-bold tracking-tight md:text-3xl">{$t('home.popular.title')}</h2>
								<p class="mt-1 text-muted-foreground">{$t('home.popular.description')}</p>
							</div>
							<a href="/explore" class="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-primary underline-offset-4 hover:underline">
								{$t('home.popular.viewAll')}
								<ArrowRight class="h-4 w-4" aria-hidden="true" />
							</a>
						</div>
						<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{#each data.popular as quiz (quiz.id)}
								<li>
									<a
										href="/quiz/{quiz.id}"
										class="group flex items-center gap-3 rounded-xl border bg-card p-2.5 transition-colors hover:border-primary/50 hover:bg-muted/40"
									>
										<div class="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
											{#if quiz.coverImageThumbUrl}
												<img
													{...coverImage(quiz.coverImageThumbUrl, [96, 192], '64px')}
													alt=""
													width="64"
													height="64"
													loading="lazy"
													class="h-full w-full object-cover"
												/>
											{:else}
												<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
													<Music class="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
												</div>
											{/if}
										</div>
										<div class="min-w-0">
											<p class="truncate font-semibold group-hover:text-primary">{quiz.title}</p>
											<p class="truncate text-sm text-muted-foreground">
												{#if quiz.kind === 'Trivia'}
													{$t('home.popular.trivia')} · {$t('home.popular.questions', { values: { count: quiz.questionCount } })}
												{:else}
													{$t('home.popular.songs', { values: { count: quiz.questionCount } })}
												{/if}
												· {quiz.creatorName}
											</p>
										</div>
									</a>
								</li>
							{/each}
						</ul>
					</div>
				</div>
			</section>
		{/if}

		<!-- Three ways to play: each card is one link -->
		<section class="border-t bg-muted/30" aria-labelledby="ways-title">
			<div class="container py-14 md:py-20">
				<div class="mx-auto max-w-5xl">
					<h2 id="ways-title" class="mb-8 text-center text-2xl font-bold tracking-tight md:text-3xl">{$t('home.ways.title')}</h2>
					<ul class="grid gap-3 md:grid-cols-3">
						{#each WAYS as way, i (way.href)}
							<li>
								<a
									href={way.href}
									onclick={way.href === '#hero-playlist' ? focusHeroInput : undefined}
									class="group flex h-full flex-col gap-2 rounded-xl border bg-card p-5 transition-colors hover:border-primary/50"
								>
									<way.icon class="h-6 w-6 text-primary" aria-hidden="true" />
									<span class="font-semibold">{$t(`home.ways.items.${i}.title`)}</span>
									<span class="text-sm text-muted-foreground">{$t(`home.ways.items.${i}.body`)}</span>
									<span class="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-medium text-primary">
										{$t(`home.ways.items.${i}.link`)}
										<ArrowRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
									</span>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			</div>
		</section>

		<!-- A playable sample, below the fold so it doesn't compete with the hero -->
		{#if data.demo}
			<!-- DemoQuiz renders its own heading (#demo-title) -->
			<section id="demo" class="scroll-mt-20 border-t" aria-labelledby="demo-title">
				<div class="container py-14 md:py-20">
					<div class="mx-auto max-w-md">
						<DemoQuiz demo={data.demo} />
					</div>
				</div>
			</section>
		{/if}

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
	</main>

	<Footer />
</div>
