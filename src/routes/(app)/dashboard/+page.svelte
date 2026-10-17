<script lang="ts">
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { credits } from '$lib/stores/credits.svelte';
	import { t } from '$lib/i18n';
	import type { Quiz } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Coins, Clock, ExternalLink, AtSign, Music, Lightbulb, Play, Tv, ChevronRight } from '@lucide/svelte';
	import { getMyUsername } from '$lib/api/users';
	import { getQuizzes } from '$lib/api/quizzes';
	import CreateOptions from '$lib/components/play/CreateOptions.svelte';
	import QuizStatusBadge from '$lib/components/app/QuizStatusBadge.svelte';
	import ActiveGamesCard from '$lib/components/app/ActiveGamesCard.svelte';

	const RECENT_COUNT = 3;

	let savedUsername = $state<string | null>(null);
	/** null while loading; an empty list shows the "create your first quiz" card. */
	let quizzes = $state<Quiz[] | null>(null);
	let quizzesFailed = $state(false);

	const recentQuizzes = $derived(
		[...(quizzes ?? [])]
			.sort((a, b) => (b.updatedAt ?? b.createdAt ?? '').localeCompare(a.updatedAt ?? a.createdAt ?? ''))
			.slice(0, RECENT_COUNT)
	);

	onMount(async () => {
		credits.fetch();
		getQuizzes().then((r) => {
			// On failure just leave the list out rather than pushing the first-quiz card.
			// Parties are throwaway games; they're listed under Mina quiz → Senaste partyn.
			if (r.success) quizzes = r.data.filter((q) => !q.isPartyOnly);
			else quizzesFailed = true;
		});
		const result = await getMyUsername();
		if (result.success) {
			savedUsername = result.data.username;
		}
	});

	function songCount(quiz: Quiz): number {
		return quiz.sections.reduce((total, section) => total + section.questions.length, 0);
	}
</script>

<svelte:head>
	<title>{$t('dashboard.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex flex-wrap items-center justify-between gap-4">
		<h1 class="text-3xl font-bold tracking-tight">
			{$t('dashboard.greeting', { values: { firstName: auth.user?.firstName } })}
		</h1>
		<Button href="/spela" size="lg" class="gap-2">
			<Play class="h-4 w-4" aria-hidden="true" />
			{$t('dashboard.play')}
		</Button>
	</div>

	<!-- Unfinished live games: continue or end them from any device (hidden when there are none) -->
	<ActiveGamesCard />

	<!-- What you can make and how: the same three ways as /skapa -->
	<section class="mb-10" aria-labelledby="create-title">
		<div class="mb-4 flex flex-wrap items-baseline justify-between gap-3">
			<h2 id="create-title" class="text-xl font-semibold tracking-tight">{$t('dashboard.create.title')}</h2>
			<a href="/credits" class="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
				<Coins class="h-4 w-4 text-amber-500" aria-hidden="true" />
				{$t('createHub.credits', { values: { count: credits.available } })}
			</a>
		</div>
		<CreateOptions compact />
	</section>

	{#if !quizzesFailed && !(quizzes && quizzes.length === 0)}
		<!-- Returning users: their latest quizzes, one tap from playing (first-timers start with the create cards above) -->
		<section class="mb-8" aria-labelledby="recent-title">
			<div class="mb-4 flex items-baseline justify-between gap-4">
				<h2 id="recent-title" class="text-xl font-semibold tracking-tight">{$t('dashboard.recent.title')}</h2>
				<a href="/quizzes" class="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
					{$t('dashboard.recent.all')}
					<ChevronRight class="h-4 w-4" aria-hidden="true" />
				</a>
			</div>
			{#if quizzes === null}
				<div class="space-y-3">
					{#each [1, 2] as n (n)}
						<Skeleton class="h-20 w-full rounded-xl" />
					{/each}
				</div>
			{:else}
				<ul class="space-y-3">
					{#each recentQuizzes as quiz (quiz.id)}
						<li class="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center">
							<a href="/quizzes/{quiz.id}/ready" class="flex min-w-0 flex-1 items-center gap-3">
								{#if quiz.coverImageThumbUrl}
									<img src={quiz.coverImageThumbUrl} alt="" class="h-14 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
								{:else}
									<div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-primary/10">
										{#if quiz.kind === 'Trivia'}
											<Lightbulb class="h-6 w-6 text-primary" aria-hidden="true" />
										{:else}
											<Music class="h-6 w-6 text-primary" aria-hidden="true" />
										{/if}
									</div>
								{/if}
								<div class="min-w-0">
									<p class="truncate font-semibold">{quiz.title}</p>
									<div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
										<QuizStatusBadge status={quiz.publicationStatus} />
										<span>{$t(quiz?.kind === 'Trivia' ? 'mc.questionCount' : 'ux.quizPage.songs', { values: { count: songCount(quiz) } })}</span>
									</div>
								</div>
							</a>
							<div class="flex gap-2">
								<Button href="/play/{quiz.id}?start=1" size="sm" class="flex-1 gap-1.5 sm:flex-none">
									<Play class="h-4 w-4" aria-hidden="true" />
									{$t('ux.quizPage.playSolo')}
								</Button>
								<Button href="/host/{quiz.id}" size="sm" variant="outline" class="flex-1 gap-1.5 sm:flex-none">
									<Tv class="h-4 w-4" aria-hidden="true" />
									{$t('ux.quizPage.host')}
								</Button>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	<!-- Account basics, kept small -->
	<div class="grid gap-4 md:grid-cols-2">
		<Card.Root>
			<Card.Header class="flex flex-col items-start justify-between gap-3 space-y-0 sm:flex-row sm:items-center">
				<div class="space-y-1">
					<Card.Title class="flex items-center gap-2 text-base">
						<Coins class="h-5 w-5 text-amber-500" aria-hidden="true" />
						{$t('dashboard.credits.title')}
						{#if credits.isLoading}
							<Skeleton class="h-6 w-10" />
						{:else}
							<Badge variant={credits.hasCredits ? 'default' : 'secondary'}>{credits.available}</Badge>
						{/if}
					</Card.Title>
					<Card.Description>{$t('dashboard.credits.explainer')}</Card.Description>
				</div>
				<Button href="/credits" variant="outline" size="sm" class="shrink-0">
					{$t('dashboard.credits.buyMore')}
				</Button>
			</Card.Header>
			{#if !credits.isLoading && !credits.canGenerate && credits.hasCredits}
				<Card.Content>
					<p class="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-600 dark:text-amber-400">
						<Clock class="h-4 w-4" aria-hidden="true" />
						{$t('dashboard.credits.rateLimit', { values: { minutes: credits.minutesUntilNextGeneration } })}
					</p>
				</Card.Content>
			{/if}
		</Card.Root>

		<Card.Root>
			<Card.Header class="flex flex-col items-start justify-between gap-3 space-y-0 sm:flex-row sm:items-center">
				<div class="space-y-1">
					<Card.Title class="flex items-center gap-2 text-base">
						<AtSign class="h-5 w-5 text-primary" aria-hidden="true" />
						{$t('dashboard.profileLink.title')}
					</Card.Title>
					<Card.Description>
						{savedUsername
							? $t('dashboard.profileLink.descriptionSet', { values: { username: savedUsername } })
							: $t('dashboard.profileLink.descriptionUnset')}
					</Card.Description>
				</div>
				{#if savedUsername}
					<Button variant="outline" size="sm" href="/u/{savedUsername}" target="_blank" rel="noopener" class="shrink-0 gap-1">
						<ExternalLink class="h-4 w-4" aria-hidden="true" />
						{$t('dashboard.profileLink.view')}
					</Button>
				{:else}
					<Button variant="outline" size="sm" href="/settings" class="shrink-0">
						{$t('dashboard.profileLink.claim')}
					</Button>
				{/if}
			</Card.Header>
		</Card.Root>
	</div>
</div>
