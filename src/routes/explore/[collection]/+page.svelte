<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import PublicQuizCard from '$lib/components/app/PublicQuizCard.svelte';
	import { Button } from '$lib/components/ui/button';
	import { SEO, JsonLd } from '$lib/components/seo';
	import { collectionTitle, collectionIntro } from '$lib/api/collections';
	import { ChevronLeft } from '@lucide/svelte';
	import type { PageData } from './$types';

	const SITE_URL = 'https://www.quizlas.se';

	let { data }: { data: PageData } = $props();

	const title = $derived(collectionTitle(data.collection, $locale));
	const intro = $derived(collectionIntro(data.collection, $locale));
	const paragraphs = $derived(
		intro
			.split(/\n\s*\n/)
			.map((p) => p.trim())
			.filter(Boolean)
	);
	const path = $derived(`/explore/${data.collection.slug}`);
	const pagePath = $derived(data.page > 1 ? `${path}?page=${data.page}` : path);
	const metaDescription = $derived(
		intro.length > 155 ? `${intro.slice(0, 152).trimEnd()}…` : intro || $t('collections.fallbackDescription', { values: { title } })
	);

	const schema = $derived({
		'@graph': [
			{
				'@type': 'CollectionPage',
				'@id': `${SITE_URL}${pagePath}#page`,
				url: `${SITE_URL}${pagePath}`,
				name: title,
				description: metaDescription,
				inLanguage: $locale?.startsWith('en') ? 'en' : 'sv',
				isPartOf: { '@type': 'WebSite', name: 'Quizlas', url: SITE_URL },
				mainEntity: {
					'@type': 'ItemList',
					numberOfItems: data.quizzes.items.length,
					itemListElement: data.quizzes.items.map((quiz, index) => ({
						'@type': 'ListItem',
						position: (data.page - 1) * data.quizzes.pageSize + index + 1,
						url: `${SITE_URL}/quiz/${quiz.id}`,
						name: quiz.title
					}))
				}
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: $t('collections.breadcrumbHome'), item: `${SITE_URL}/` },
					{ '@type': 'ListItem', position: 2, name: $t('explore.title'), item: `${SITE_URL}/explore` },
					{ '@type': 'ListItem', position: 3, name: title, item: `${SITE_URL}${path}` }
				]
			}
		]
	});
</script>

<SEO
	title={data.page > 1
		? `${title} – ${$t('collections.pageNumber', { values: { page: data.page } })}`
		: $t('collections.pageTitle', { values: { title } })}
	description={metaDescription}
	url={pagePath}
/>
<JsonLd {schema} />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container py-8 md:py-12">
			<nav aria-label={$t('collections.breadcrumbLabel')} class="mb-6 text-sm text-muted-foreground">
				<ol class="flex flex-wrap items-center gap-1">
					<li><a href="/" class="hover:text-foreground hover:underline">{$t('collections.breadcrumbHome')}</a></li>
					<li aria-hidden="true">/</li>
					<li><a href="/explore" class="hover:text-foreground hover:underline">{$t('explore.title')}</a></li>
					<li aria-hidden="true">/</li>
					<li aria-current="page" class="text-foreground">{title}</li>
				</ol>
			</nav>

			<header class="mx-auto mb-10 max-w-3xl text-center">
				<h1 class="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
				<p class="mt-2 text-sm text-muted-foreground">
					{$t('explore.quizzesAvailable', { values: { count: data.quizzes.totalCount } })}
				</p>
				{#if data.page === 1}
					<div class="mt-6 space-y-3 text-left text-base leading-relaxed text-muted-foreground md:text-center">
						{#each paragraphs as paragraph, i (i)}
							<p>{paragraph}</p>
						{/each}
					</div>
				{/if}
			</header>

			{#if data.quizzes.items.length === 0}
				<div class="py-16 text-center">
					<p class="text-muted-foreground">{$t('collections.empty')}</p>
					<Button href="/explore" variant="outline" class="mt-4">{$t('collections.backToExplore')}</Button>
				</div>
			{:else}
				<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{#each data.quizzes.items as quiz (quiz.id)}
						<PublicQuizCard {quiz} />
					{/each}
				</div>

				{#if data.page > 1 || data.quizzes.hasNextPage}
					<nav aria-label={$t('collections.pagination')} class="mt-10 flex items-center justify-center gap-3">
						{#if data.page > 1}
							<Button variant="outline" href={data.page === 2 ? path : `${path}?page=${data.page - 1}`}>
								{$t('collections.previousPage')}
							</Button>
						{/if}
						{#if data.quizzes.hasNextPage}
							<Button variant="outline" href="{path}?page={data.page + 1}">
								{$t('collections.nextPage')}
							</Button>
						{/if}
					</nav>
				{/if}
			{/if}

			<div class="mt-12 text-center">
				<a href="/explore" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
					<ChevronLeft class="h-4 w-4" />
					{$t('collections.backToExplore')}
				</a>
			</div>
		</div>
	</main>

	<Footer />
</div>
