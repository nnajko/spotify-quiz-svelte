<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t, locale } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { getQuiz } from '$lib/api/quizzes';
	import { getQuizAnalytics, type QuizAnalytics } from '$lib/api/play-tracking';
	import type { Quiz } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { ArrowLeft, BarChart3, Play, CheckCircle2, Users, User } from '@lucide/svelte';

	const quizId = $derived(page.params.id ?? '');

	let quiz = $state<Quiz | null>(null);
	let analytics = $state<QuizAnalytics | null>(null);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);

	const peakDay = $derived(
		analytics ? Math.max(1, ...analytics.daily.map((d) => d.plays)) : 1
	);
	const completionPercent = $derived(
		analytics?.completionRate !== null && analytics?.completionRate !== undefined
			? Math.round(analytics.completionRate * 100)
			: null
	);

	function shortDate(iso: string) {
		// iso is YYYY-MM-DD; render as M/D in user locale.
		return new Date(iso + 'T00:00:00Z').toLocaleDateString($locale ?? 'en', {
			month: 'numeric',
			day: 'numeric'
		});
	}

	onMount(async () => {
		isLoading = true;
		loadError = null;
		const [quizResult, analyticsResult] = await Promise.all([
			getQuiz(quizId),
			getQuizAnalytics(quizId)
		]);
		if (quizResult.success) {
			quiz = quizResult.data;
		}
		if (analyticsResult.success) {
			analytics = analyticsResult.data;
		} else {
			loadError = translateError(analyticsResult.error);
		}
		isLoading = false;
	});
</script>

<svelte:head>
	<title>{$t('analytics.pageTitle')}</title>
</svelte:head>

<div class="container py-8 max-w-4xl">
	<Button variant="ghost" size="sm" href="/quizzes/{quizId}" class="mb-4">
		<ArrowLeft class="mr-2 h-4 w-4" />
		{$t('analytics.backToQuiz')}
	</Button>

	<div class="mb-6">
		<h1 class="text-3xl font-bold tracking-tight flex items-center gap-2">
			<BarChart3 class="h-7 w-7 text-primary" />
			{$t('analytics.title')}
		</h1>
		{#if quiz}
			<p class="text-muted-foreground mt-1">{quiz.title}</p>
		{/if}
	</div>

	{#if isLoading}
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
			{#each Array(4) as _}
				<Skeleton class="h-24 w-full" />
			{/each}
		</div>
		<Skeleton class="h-64 w-full" />
	{:else if loadError}
		<Card.Root>
			<Card.Content class="py-10 text-center">
				<p class="text-destructive">{loadError}</p>
			</Card.Content>
		</Card.Root>
	{:else if analytics}
		<!-- Headline numbers -->
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
			<Card.Root>
				<Card.Content class="pt-5">
					<div class="flex items-center gap-2 text-sm text-muted-foreground mb-1">
						<Play class="h-4 w-4" />
						{$t('analytics.totalPlays')}
					</div>
					<div class="text-3xl font-bold tabular-nums">{analytics.totalPlays}</div>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Content class="pt-5">
					<div class="flex items-center gap-2 text-sm text-muted-foreground mb-1">
						<CheckCircle2 class="h-4 w-4" />
						{$t('analytics.completed')}
					</div>
					<div class="text-3xl font-bold tabular-nums">
						{analytics.completedPlays}
						{#if completionPercent !== null}
							<span class="ml-2 text-sm font-normal text-muted-foreground">
								{completionPercent}%
							</span>
						{/if}
					</div>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Content class="pt-5">
					<div class="flex items-center gap-2 text-sm text-muted-foreground mb-1">
						<User class="h-4 w-4" />
						{$t('analytics.solo')}
					</div>
					<div class="text-3xl font-bold tabular-nums">{analytics.soloPlays}</div>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Content class="pt-5">
					<div class="flex items-center gap-2 text-sm text-muted-foreground mb-1">
						<Users class="h-4 w-4" />
						{$t('analytics.hosted')}
					</div>
					<div class="text-3xl font-bold tabular-nums">{analytics.hostedPlays}</div>
				</Card.Content>
			</Card.Root>
		</div>

		<!-- Daily-plays bar chart, last 30 days. Plain HTML/CSS bars; the data is
			small enough that a chart library would be overkill. -->
		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('analytics.last30Days')}</Card.Title>
				<Card.Description>
					{$t('analytics.playsInWindow', { values: { count: analytics.playsLast30Days } })}
				</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if analytics.playsLast30Days === 0}
					<p class="text-center text-sm text-muted-foreground py-12">
						{$t('analytics.noPlaysYet')}
					</p>
				{:else}
					<div class="flex items-end gap-1 h-40">
						{#each analytics.daily as point (point.date)}
							{@const height = point.plays === 0 ? 2 : Math.max(4, (point.plays / peakDay) * 100)}
							<div class="flex-1 flex flex-col items-center gap-1 min-w-0">
								<div
									class="w-full rounded-t transition-colors {point.plays > 0
										? 'bg-primary'
										: 'bg-muted'}"
									style="height: {height}%;"
									title="{shortDate(point.date)}: {point.plays}"
								></div>
							</div>
						{/each}
					</div>
					<!-- Sparse axis labels: first / midpoint / last to avoid 30 cramped tick labels -->
					<div class="flex justify-between text-xs text-muted-foreground mt-2">
						<span>{shortDate(analytics.daily[0].date)}</span>
						<span>{shortDate(analytics.daily[Math.floor(analytics.daily.length / 2)].date)}</span>
						<span>{shortDate(analytics.daily[analytics.daily.length - 1].date)}</span>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>

		{#if analytics.totalPlays > 0 && completionPercent !== null && completionPercent < 50}
			<div class="mt-4">
				<Badge variant="outline">{$t('analytics.tip.lowCompletion')}</Badge>
			</div>
		{/if}
	{/if}
</div>
