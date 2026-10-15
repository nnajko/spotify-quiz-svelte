<script lang="ts">
	import { t } from '$lib/i18n';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import CreatorCta from '$lib/components/live/CreatorCta.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Trophy, Users, Play, Music } from '@lucide/svelte';
	import { gameResultImagePath } from '$lib/utils/game-result';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SITE_URL = 'https://www.quizlas.se';

	const result = $derived(data.result);
	const quiz = $derived(data.quiz);

	const headline = $derived.by(() => {
		if (!result) return $t('guestEnd.page.titleGeneric');
		const values = { place: result.place ?? 1, total: result.total };
		if (result.kind === 't') return $t('guestEnd.page.titleTeam', { values });
		if (result.kind === 'h') return $t('guestEnd.page.titleHost', { values });
		return $t('guestEnd.page.titlePlayer', { values });
	});

	const description = $derived(quiz ? $t('guestEnd.page.description') : $t('guestEnd.page.descriptionGeneric'));
	const image = $derived(result ? `${SITE_URL}${gameResultImagePath(result)}` : undefined);
	const steps = ['step1', 'step2', 'step3'] as const;
</script>

<SEO title={headline} {description} url="/resultat" {image} noindex />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main class="container max-w-2xl flex-1 space-y-8 py-10">
		<section class="space-y-3 text-center">
			<span class="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10" aria-hidden="true">
				{#if result?.kind === 'h'}
					<Users class="size-8 text-primary" />
				{:else}
					<Trophy class="size-8 text-warning" />
				{/if}
			</span>
			<h1 class="text-3xl font-bold tracking-tight md:text-4xl">{headline}</h1>
			{#if result?.score !== null && result?.score !== undefined}
				<p class="text-lg text-muted-foreground">{$t('guestEnd.page.scoreLine', { values: { score: result.score } })}</p>
			{/if}
			{#if result && result.kind !== 'h'}
				<p class="text-lg font-semibold text-primary">{$t('guestEnd.page.beatIt')}</p>
			{/if}
		</section>

		{#if quiz}
			<section class="overflow-hidden rounded-2xl border bg-card" aria-labelledby="result-quiz-title">
				<div class="flex items-center gap-4 p-4">
					{#if quiz.coverImageUrl}
						<img src={quiz.coverImageUrl} alt="" class="size-20 shrink-0 rounded-lg object-cover" loading="lazy" />
					{:else}
						<span class="flex size-20 shrink-0 items-center justify-center rounded-lg bg-primary/10" aria-hidden="true">
							<Music class="size-8 text-primary" />
						</span>
					{/if}
					<div class="min-w-0">
						<p class="text-sm text-muted-foreground">{$t('guestEnd.page.quizLabel')}</p>
						<h2 id="result-quiz-title" class="truncate text-xl font-semibold">{quiz.title}</h2>
						<p class="text-sm text-muted-foreground">{$t('guestEnd.page.songs', { values: { count: quiz.songCount } })}</p>
					</div>
				</div>
				<div class="border-t p-4">
					<Button href="/quiz/{quiz.id}" size="lg" class="h-12 w-full gap-2">
						<Play class="size-5" aria-hidden="true" />
						{$t('guestEnd.page.playQuiz')}
					</Button>
				</div>
			</section>
		{/if}

		<CreatorCta source="share" />

		<section aria-labelledby="result-how-title" class="space-y-4">
			<h2 id="result-how-title" class="text-center text-xl font-semibold">{$t('guestEnd.page.howTitle')}</h2>
			<ol class="grid gap-3 sm:grid-cols-3">
				{#each steps as step, i (step)}
					<li class="flex items-center gap-3 rounded-xl border p-4 sm:flex-col sm:text-center">
						<span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</span>
						<span class="text-sm">{$t(`guestEnd.page.steps.${step}`)}</span>
					</li>
				{/each}
			</ol>
		</section>
	</main>

	<Footer />
</div>
