<script lang="ts">
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { credits } from '$lib/stores/credits.svelte';
	import { t, locale } from '$lib/i18n';
	import { formatDate } from '$lib/utils/date-format';
	import type { CreditInfo } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { HelpCircle, Plus, Sparkles, Coins, Clock, Gift, CreditCard, ShieldCheck, ShoppingCart, Trophy, ExternalLink, AtSign } from '@lucide/svelte';
	import { getMyUsername } from '$lib/api/users';
	import { getQuizzes } from '$lib/api/quizzes';

	let savedUsername = $state<string | null>(null);
	/** null while loading; false shows the "create your first quiz" card first. */
	let hasQuizzes = $state<boolean | null>(null);

	onMount(async () => {
		credits.fetch();
		getQuizzes().then((r) => {
			hasQuizzes = r.success ? r.data.length > 0 : true;
		});
		const result = await getMyUsername();
		if (result.success) {
			savedUsername = result.data.username;
		}
	});

	// Get icon for credit source
	function getSourceIcon(source: string) {
		switch (source) {
			case 'registration_bonus':
				return Gift;
			case 'purchase':
				return CreditCard;
			case 'admin_grant':
				return ShieldCheck;
			default:
				return Coins;
		}
	}

	// Group credits by source and granted date
	function groupCredits(creditsList: CreditInfo[]) {
		const groups = new Map<string, { source: string; grantedAt: string; count: number }>();
		for (const credit of creditsList) {
			// Normalize grantedAt to date only (YYYY-MM-DD) for grouping
			const grantedDate = credit.grantedAt.split('T')[0];
			const key = `${credit.source}|${grantedDate}`;
			const existing = groups.get(key);
			if (existing) {
				existing.count++;
			} else {
				groups.set(key, { source: credit.source, grantedAt: credit.grantedAt, count: 1 });
			}
		}
		return Array.from(groups.values());
	}
</script>

<svelte:head>
	<title>{$t('dashboard.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<!-- Welcome Header -->
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">
			{$t('dashboard.greeting', { values: { firstName: auth.user?.firstName } })}
		</h1>
		<p class="text-muted-foreground">
			{$t('dashboard.description')}
		</p>
	</div>

	{#if hasQuizzes === false}
		<!-- First-run: the welcome credit is waiting, so lead with creating a quiz -->
		<Card.Root class="mb-8 border-primary/40 bg-primary/5">
			<Card.Header>
				<Card.Title class="flex items-center gap-2 text-xl">
					<Sparkles class="h-5 w-5 text-primary" aria-hidden="true" />
					{$t('ux.dashboard.firstQuizTitle')}
				</Card.Title>
				<Card.Description>{$t('ux.dashboard.firstQuizDescription')}</Card.Description>
			</Card.Header>
			<Card.Content>
				<Button href="/quizzes/new" size="lg" class="gap-2">
					<Plus class="h-4 w-4" aria-hidden="true" />
					{$t('ux.dashboard.firstQuizButton')}
				</Button>
			</Card.Content>
		</Card.Root>
	{/if}

	<!-- Public Profile CTA -->
	<Card.Root class="mb-8">
		<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
			<Card.Title class="flex items-center gap-2">
				<AtSign class="h-5 w-5 text-primary" />
				{$t('dashboard.profileLink.title')}
			</Card.Title>
			{#if savedUsername}
				<Button variant="outline" size="sm" href="/u/{savedUsername}" target="_blank" rel="noopener" class="gap-1">
					<ExternalLink class="h-4 w-4" />
					{$t('dashboard.profileLink.view')}
				</Button>
			{:else}
				<Button variant="outline" size="sm" href="/settings">
					{$t('dashboard.profileLink.claim')}
				</Button>
			{/if}
		</Card.Header>
		<Card.Content>
			{#if savedUsername}
				<p class="text-sm text-muted-foreground">
					{$t('dashboard.profileLink.descriptionSet', { values: { username: savedUsername } })}
				</p>
			{:else}
				<p class="text-sm text-muted-foreground">
					{$t('dashboard.profileLink.descriptionUnset')}
				</p>
			{/if}
		</Card.Content>
	</Card.Root>

	<!-- Credits Section -->
	<Card.Root class="mb-8">
		<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
			<div>
				<Card.Title class="flex items-center gap-2">
					<Coins class="h-5 w-5 text-amber-500" />
					{$t('dashboard.credits.title')}
				</Card.Title>
			</div>
			<div class="flex items-center gap-2">
				{#if credits.isLoading}
					<Skeleton class="h-6 w-24" />
				{:else}
					<Badge variant={credits.hasCredits ? 'default' : 'secondary'} class="text-lg px-3 py-1">
						{credits.available}
					</Badge>
				{/if}
				<Button href="/credits" variant="outline" size="sm" class="gap-1">
					<ShoppingCart class="h-4 w-4" />
					{$t('dashboard.credits.buyMore')}
				</Button>
			</div>
		</Card.Header>
		<Card.Content>
			{#if credits.isLoading}
				<div class="space-y-3">
					<Skeleton class="h-4 w-48" />
					<Skeleton class="h-12 w-full" />
				</div>
			{:else if !credits.hasCredits}
				<p class="text-muted-foreground">
					{$t('dashboard.credits.noCredits')}
				</p>
			{:else}
				<p class="text-sm text-muted-foreground mb-4">
					{$t('dashboard.credits.available', { values: { count: credits.available } })}
				</p>

				{#if !credits.canGenerate && credits.hasCredits}
					<div class="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-600 dark:text-amber-400 mb-4">
						<Clock class="h-4 w-4" />
						{$t('dashboard.credits.rateLimit', { values: { minutes: credits.minutesUntilNextGeneration } })}
					</div>
				{/if}

				<!-- Credits List -->
				<div class="space-y-2">
					{#each groupCredits(credits.credits) as group (`${group.source}|${group.grantedAt}`)}
						{@const SourceIcon = getSourceIcon(group.source)}
						<div class="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
							<div class="flex items-center gap-3">
								<div class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
									<SourceIcon class="h-4 w-4 text-primary" />
								</div>
								<div>
									<p class="text-sm font-medium">
										{$t(`dashboard.credits.source.${group.source}`)}
									</p>
									<p class="text-xs text-muted-foreground">
										{$t('dashboard.credits.grantedAt', { values: { date: formatDate(group.grantedAt, $locale ?? 'sv') } })}
									</p>
								</div>
							</div>
							<Badge variant="outline">{group.count}</Badge>
						</div>
					{/each}
				</div>
			{/if}
		</Card.Content>
	</Card.Root>

	<!-- Quick Actions -->
	<div class="mb-8 grid gap-4 md:grid-cols-2">
		<Card.Root class="hover:bg-muted/50 transition-colors">
			<a href="/quizzes/new" class="block">
				<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
					<Card.Title class="text-sm font-medium">{$t('dashboard.cards.createQuiz.title')}</Card.Title>
					<Sparkles class="h-4 w-4 text-muted-foreground" />
				</Card.Header>
				<Card.Content>
					<p class="text-xs text-muted-foreground">
						{$t('dashboard.cards.createQuiz.description')}
					</p>
				</Card.Content>
			</a>
		</Card.Root>

		<Card.Root class="hover:bg-muted/50 transition-colors">
			<a href="/quizzes" class="block">
				<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
					<Card.Title class="text-sm font-medium">{$t('dashboard.cards.myQuizzes.title')}</Card.Title>
					<Trophy class="h-4 w-4 text-muted-foreground" />
				</Card.Header>
				<Card.Content>
					<p class="text-xs text-muted-foreground">
						{$t('dashboard.cards.myQuizzes.description')}
					</p>
				</Card.Content>
			</a>
		</Card.Root>
	</div>

	<!-- Getting Started -->
	<Card.Root>
		<Card.Header>
			<Card.Title>{$t('dashboard.gettingStarted.title')}</Card.Title>
			<Card.Description>{$t('dashboard.gettingStarted.description')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<ol class="ml-4 list-decimal space-y-4 text-sm">
				<li>
					<span class="font-medium">{$t('dashboard.gettingStarted.steps.connect.title')}</span>
					<p class="text-muted-foreground">
						{$t('dashboard.gettingStarted.steps.connect.description')}
					</p>
				</li>
				<li>
					<span class="font-medium">{$t('dashboard.gettingStarted.steps.select.title')}</span>
					<p class="text-muted-foreground">
						{$t('dashboard.gettingStarted.steps.select.description')}
					</p>
				</li>
				<li>
					<span class="font-medium">{$t('dashboard.gettingStarted.steps.generate.title')}</span>
					<p class="text-muted-foreground">
						{$t('dashboard.gettingStarted.steps.generate.description')}
					</p>
				</li>
				<li>
					<span class="font-medium">{$t('dashboard.gettingStarted.steps.share.title')}</span>
					<p class="text-muted-foreground">
						{$t('dashboard.gettingStarted.steps.share.description')}
					</p>
				</li>
			</ol>
		</Card.Content>
		<Card.Footer class="flex flex-wrap gap-2">
			<Button href="/quizzes/new">
				<Plus class="mr-2 h-4 w-4" />
				{$t('dashboard.gettingStarted.button')}
			</Button>
			<Button variant="outline" href="/guide">
				<HelpCircle class="mr-2 h-4 w-4" />
				{$t('dashboard.gettingStarted.guideButton')}
			</Button>
		</Card.Footer>
	</Card.Root>


</div>
