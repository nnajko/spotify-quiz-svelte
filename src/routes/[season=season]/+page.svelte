<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import * as Accordion from '$lib/components/ui/accordion';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import PublicQuizCard from '$lib/components/app/PublicQuizCard.svelte';
	import { SEO, JsonLd } from '$lib/components/seo';
	import { ChevronRight, Headphones, ListMusic, Sparkles, Tv } from '@lucide/svelte';
	import { registerUrl } from '$lib/utils/redirect';
	import { SEASONS, daysUntilSeason, getSeason, isSeasonActive } from '$lib/seasons';
	import type { PageData } from './$types';

	const SITE_URL = 'https://www.quizlas.se';

	let { data }: { data: PageData } = $props();

	const season = $derived(getSeason(data.slug)!);
	const key = $derived(`seasons.${data.slug}`);
	// The server's clock, so badges and countdowns hydrate without a mismatch.
	const now = $derived(new Date(data.now));
	const active = $derived(isSeasonActive(season, now));

	const createPath = $derived(`/quizzes/new?tema=${data.slug}`);
	const createHref = $derived(auth.isAuthenticated ? createPath : registerUrl(createPath));

	const otherSeasons = $derived(SEASONS.filter((s) => s.slug !== data.slug));

	const howSteps = [
		{ key: 'solo', icon: Headphones },
		{ key: 'night', icon: Tv },
		{ key: 'create', icon: ListMusic }
	] as const;

	const faqSchema = $derived({
		'@type': 'FAQPage',
		mainEntity: Array.from({ length: season.faqCount }, (_, i) => ({
			'@type': 'Question',
			name: $t(`${key}.faq.${i}.question`),
			acceptedAnswer: { '@type': 'Answer', text: $t(`${key}.faq.${i}.answer`) }
		}))
	});

	const breadcrumbSchema = $derived({
		'@type': 'BreadcrumbList',
		itemListElement: [
			{ '@type': 'ListItem', position: 1, name: $t('seasons.common.breadcrumbHome'), item: `${SITE_URL}/` },
			{ '@type': 'ListItem', position: 2, name: $t(`${key}.name`), item: `${SITE_URL}/${data.slug}` }
		]
	});

	const itemListSchema = $derived({
		'@type': 'ItemList',
		name: $t('seasons.common.itemListName', { values: { name: $t(`${key}.name`) } }),
		itemListElement: data.quizzes.map((quiz, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			url: `${SITE_URL}/quiz/${quiz.id}`,
			name: quiz.title
		}))
	});
</script>

<SEO title={$t(`${key}.seoTitle`)} description={$t(`${key}.seoDescription`)} url="/{data.slug}" />
<JsonLd schema={breadcrumbSchema} />
<JsonLd schema={faqSchema} />
{#if data.quizzes.length > 0}
	<JsonLd schema={itemListSchema} />
{/if}

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<!-- Hero -->
		<section class="hero-glow container pb-12 pt-8 md:pt-12">
			<nav aria-label={$t('seasons.common.breadcrumbHome')} class="mx-auto mb-8 max-w-4xl text-sm text-muted-foreground">
				<ol class="flex items-center gap-1">
					<li><a href="/" class="hover:text-foreground hover:underline">{$t('seasons.common.breadcrumbHome')}</a></li>
					<li aria-hidden="true"><ChevronRight class="h-3.5 w-3.5" /></li>
					<li aria-current="page" class="text-foreground">{$t(`${key}.name`)}</li>
				</ol>
			</nav>

			<div class="mx-auto flex max-w-4xl flex-col items-center gap-5 text-center">
				<div class="flex items-center gap-2">
					<span class="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
						<season.icon class="h-5 w-5" />
					</span>
					<span class="text-sm font-semibold uppercase tracking-wider text-primary">
						{$t('seasons.common.eyebrow')}
					</span>
					{#if active}
						<Badge variant="secondary">{$t('seasons.common.activeNow')}</Badge>
					{/if}
				</div>
				<h1 class="text-3xl font-bold leading-tight tracking-tighter md:text-5xl">{$t(`${key}.h1`)}</h1>
				<p class="max-w-2xl text-lg text-muted-foreground">{$t(`${key}.intro.0`)}</p>
				<div class="flex flex-col gap-3 sm:flex-row">
					<Button size="lg" href={createHref}>
						<Sparkles class="h-4 w-4" />
						{$t(`${key}.createCta`)}
					</Button>
					{#if data.quizzes.length > 0}
						<Button size="lg" variant="outline" href="#quiz-lista">{$t('seasons.common.curatedTitle')}</Button>
					{/if}
				</div>
				{#if !auth.isAuthenticated}
					<p class="text-sm text-muted-foreground">{$t('seasons.common.createSignedOut')}</p>
				{/if}
			</div>
		</section>

		<!-- Curated quizzes -->
		<section id="quiz-lista" class="border-t bg-muted/30" aria-labelledby="curated-title">
			<div class="container py-12 md:py-16">
				<div class="mx-auto max-w-6xl">
					<div class="mb-8 text-center">
						<h2 id="curated-title" class="text-2xl font-bold tracking-tight md:text-3xl">
							{$t('seasons.common.curatedTitle')}
						</h2>
						<p class="mt-2 text-muted-foreground">{$t('seasons.common.curatedSubtitle')}</p>
					</div>

					{#if data.quizzes.length > 0}
						<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
							{#each data.quizzes as quiz (quiz.id)}
								<PublicQuizCard {quiz} />
							{/each}
						</div>
					{:else}
						<div class="mx-auto max-w-xl rounded-xl border border-dashed bg-background p-8 text-center">
							<p class="text-muted-foreground">{$t('seasons.common.curatedEmpty')}</p>
							<div class="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
								<Button href={createHref}>{$t(`${key}.createCta`)}</Button>
								<Button variant="outline" href="/explore">{$t('seasons.common.seeAllQuizzes')}</Button>
							</div>
						</div>
					{/if}
				</div>
			</div>
		</section>

		<!-- Make your own -->
		<section class="border-t" aria-labelledby="create-title">
			<div class="container py-12 md:py-16">
				<div class="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[1.2fr_1fr]">
					<div class="flex flex-col gap-4">
						<h2 id="create-title" class="text-2xl font-bold tracking-tight md:text-3xl">
							{$t('seasons.common.createTitle')}
						</h2>
						<p class="text-muted-foreground">{$t(`${key}.intro.1`)}</p>
						<div>
							<Button size="lg" href={createHref}>
								<Sparkles class="h-4 w-4" />
								{$t(`${key}.createCta`)}
							</Button>
						</div>
					</div>
					<ol class="grid gap-3">
						{#each howSteps as step, i (step.key)}
							<li class="flex gap-4 rounded-xl border bg-card p-4">
								<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
									<step.icon class="h-5 w-5" />
								</span>
								<div>
									<h3 class="font-semibold">
										<span class="sr-only">{i + 1}. </span>{$t(`seasons.common.how.${step.key}.title`)}
									</h3>
									<p class="text-sm text-muted-foreground">{$t(`seasons.common.how.${step.key}.body`)}</p>
								</div>
							</li>
						{/each}
					</ol>
				</div>
			</div>
		</section>

		<!-- FAQ -->
		<section class="border-t bg-muted/30" aria-labelledby="faq-title">
			<div class="container py-12 md:py-16">
				<div class="mx-auto max-w-3xl">
					<h2 id="faq-title" class="mb-8 text-center text-2xl font-bold tracking-tight md:text-3xl">
						{$t('seasons.common.faqTitle')}
					</h2>
					<!-- hiddenUntilFound keeps closed answers in the DOM: crawlable and find-in-page searchable. -->
					<Accordion.Root type="multiple" class="border-y">
						{#each { length: season.faqCount } as _, i (i)}
							<Accordion.Item value="faq-{i}">
								<Accordion.Trigger class="items-center py-4 text-base font-semibold md:text-lg">
									{$t(`${key}.faq.${i}.question`)}
								</Accordion.Trigger>
								<Accordion.Content hiddenUntilFound class="pb-4">
									<p class="text-base leading-relaxed text-muted-foreground">{$t(`${key}.faq.${i}.answer`)}</p>
								</Accordion.Content>
							</Accordion.Item>
						{/each}
					</Accordion.Root>
				</div>
			</div>
		</section>

		<!-- Other seasons -->
		<nav class="border-t" aria-labelledby="other-seasons-title">
			<div class="container py-10">
				<h2 id="other-seasons-title" class="mb-4 text-center text-lg font-semibold">
					{$t('seasons.common.otherSeasons')}
				</h2>
				<ul class="mx-auto grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{#each otherSeasons as other (other.slug)}
						{@const days = daysUntilSeason(other, now)}
						<li class="min-w-0">
							<a
								href="/{other.slug}"
								class="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent"
							>
								<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
									<other.icon class="h-4 w-4" />
								</span>
								<span class="min-w-0">
									<span class="block truncate font-medium">{$t(`seasons.${other.slug}.name`)}</span>
									<span class="block text-xs text-muted-foreground">
										{days === 0
											? $t('seasons.common.activeNow')
											: $t('seasons.common.startsIn', { values: { days } })}
									</span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</nav>
	</main>

	<Footer />
</div>
