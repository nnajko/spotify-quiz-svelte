<script lang="ts">
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { getModerationOverview } from '$lib/api/moderation';
	import type { ModerationOverview } from '$lib/types/moderation';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/components/ui/table';
	import { Bot, ListFilter, RefreshCw, ShieldCheck } from '@lucide/svelte';

	const periods = [7, 30, 90];

	let overview = $state<ModerationOverview | null>(null);
	let days = $state(30);
	let isLoading = $state(true);
	let loadFailed = $state(false);

	async function load() {
		isLoading = true;
		loadFailed = false;
		const result = await getModerationOverview(days);
		if (result.success) {
			overview = result.data;
		} else {
			loadFailed = true;
		}
		isLoading = false;
	}

	function selectPeriod(value: number) {
		days = value;
		load();
	}

	function categoryLabel(category: string): string {
		const key = `admin.moderation.category.${category}`;
		const label = $t(key);
		return label === key ? category : label;
	}

	onMount(load);
</script>

<svelte:head>
	<title>{$t('admin.moderation.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex flex-wrap items-start justify-between gap-4">
		<div class="max-w-3xl">
			<h1 class="flex items-center gap-2 text-3xl font-bold tracking-tight">
				<Bot class="h-7 w-7 text-primary" aria-hidden="true" />
				{$t('admin.moderation.title')}
			</h1>
			<p class="mt-1 text-muted-foreground">{$t('admin.moderation.description')}</p>
		</div>
		<Button variant="outline" href="/admin/moderation/terms">
			<ListFilter class="mr-2 h-4 w-4" aria-hidden="true" />
			{$t('admin.moderation.manageTerms')}
		</Button>
	</div>

	{#if isLoading && !overview}
		<div class="grid gap-4 md:grid-cols-3">
			{#each [1, 2, 3] as i (i)}
				<Skeleton class="h-28 w-full" />
			{/each}
		</div>
	{:else if loadFailed && !overview}
		<Card.Root>
			<Card.Content class="flex flex-col items-center gap-4 py-10 text-center">
				<p class="text-muted-foreground">{$t('admin.moderation.loadError')}</p>
				<Button variant="outline" onclick={load}>
					<RefreshCw class="mr-2 h-4 w-4" aria-hidden="true" />
					{$t('common.tryAgain')}
				</Button>
			</Card.Content>
		</Card.Root>
	{:else if overview}
		<!-- Mode -->
		<Card.Root class="mb-6 {overview.mode === 'Shadow' ? 'border-primary/50 bg-primary/5' : ''}">
			<Card.Header>
				<div class="flex flex-wrap items-center gap-3">
					<ShieldCheck class="h-5 w-5 text-primary" aria-hidden="true" />
					<Card.Title class="text-lg">
						{$t('admin.moderation.mode.label')}: {$t(`admin.moderation.mode.${overview.mode}`)}
					</Card.Title>
				</div>
				<Card.Description>{$t(`admin.moderation.mode.${overview.mode}Explanation`)}</Card.Description>
			</Card.Header>
			<Card.Content>
				<dl class="grid gap-3 text-sm sm:grid-cols-3">
					<div>
						<dt class="text-muted-foreground">{$t('admin.moderation.settings.threshold')}</dt>
						<dd class="font-medium">{Math.round(overview.autoApproveMinConfidence * 100)} %</dd>
					</div>
					<div>
						<dt class="text-muted-foreground">{$t('admin.moderation.settings.model')}</dt>
						<dd class="font-medium break-all">{overview.modelName}</dd>
					</div>
					<div>
						<dt class="text-muted-foreground">{$t('admin.moderation.settings.wordList')}</dt>
						<dd class="font-medium">
							{$t('admin.moderation.settings.wordListValue', {
								values: {
									builtIn: overview.builtInDenyTermCount,
									deny: overview.customDenyTermCount,
									allow: overview.customAllowTermCount
								}
							})}
						</dd>
					</div>
				</dl>
			</Card.Content>
		</Card.Root>

		<!-- Period -->
		<div class="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={$t('admin.moderation.period.label')}>
			{#each periods as period (period)}
				<Button
					variant={days === period ? 'default' : 'outline'}
					size="sm"
					aria-pressed={days === period}
					onclick={() => selectPeriod(period)}
					disabled={isLoading}
				>
					{$t('admin.moderation.period.days', { values: { days: period } })}
				</Button>
			{/each}
		</div>

		<!-- Stats -->
		<div class="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
			<Card.Root>
				<Card.Header class="pb-2">
					<Card.Description>{$t('admin.moderation.stats.reviews')}</Card.Description>
					<Card.Title class="text-3xl">{overview.reviewsInPeriod}</Card.Title>
				</Card.Header>
			</Card.Root>
			<Card.Root>
				<Card.Header class="pb-2">
					<Card.Description>{$t('admin.moderation.stats.wouldApprove')}</Card.Description>
					<Card.Title class="text-3xl">{overview.wouldApprove}</Card.Title>
				</Card.Header>
			</Card.Root>
			<Card.Root>
				<Card.Header class="pb-2">
					<Card.Description>{$t('admin.moderation.stats.wouldRequestChanges')}</Card.Description>
					<Card.Title class="text-3xl">{overview.wouldRequestChanges}</Card.Title>
				</Card.Header>
			</Card.Root>
			<Card.Root>
				<Card.Header class="pb-2">
					<Card.Description>{$t('admin.moderation.stats.wouldLeaveForHuman')}</Card.Description>
					<Card.Title class="text-3xl">{overview.wouldLeaveForHuman}</Card.Title>
				</Card.Header>
			</Card.Root>
		</div>

		<!-- Agreement -->
		<Card.Root class="mb-6">
			<Card.Header>
				<Card.Description>{$t('admin.moderation.stats.agreement')}</Card.Description>
				{#if overview.agreementRate !== null}
					<Card.Title class="text-3xl">{Math.round(overview.agreementRate * 100)} %</Card.Title>
					<p class="text-sm text-muted-foreground">
						{$t('admin.moderation.stats.agreementDetail', {
							values: { agreements: overview.agreements, compared: overview.compared }
						})}
					</p>
				{:else}
					<p class="text-muted-foreground">{$t('admin.moderation.stats.agreementEmpty')}</p>
				{/if}
				{#if overview.deferredToHuman > 0}
					<p class="text-sm text-muted-foreground">
						{$t('admin.moderation.stats.deferred', { values: { count: overview.deferredToHuman } })}
					</p>
				{/if}
			</Card.Header>
		</Card.Root>

		<!-- Disagreements -->
		<Card.Root>
			<Card.Header>
				<Card.Title class="text-lg">{$t('admin.moderation.disagreements.title')}</Card.Title>
				<Card.Description>{$t('admin.moderation.disagreements.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if overview.disagreementList.length === 0}
					<p class="text-muted-foreground">{$t('admin.moderation.disagreements.empty')}</p>
				{:else}
					<div class="overflow-x-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{$t('admin.moderation.disagreements.quiz')}</TableHead>
									<TableHead>{$t('admin.moderation.disagreements.ai')}</TableHead>
									<TableHead>{$t('admin.moderation.disagreements.you')}</TableHead>
									<TableHead>{$t('admin.moderation.disagreements.reason')}</TableHead>
									<TableHead>{$t('admin.moderation.disagreements.date')}</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{#each overview.disagreementList as item (item.quizId)}
									<TableRow>
										<TableCell>
											<a href={`/quiz/${item.quizId}?preview=1`} target="_blank" rel="noopener" class="font-medium hover:underline">
												{item.quizTitle}
											</a>
										</TableCell>
										<TableCell>
											<div class="flex flex-wrap items-center gap-1">
												<Badge variant="outline">{$t(`admin.moderation.decision.${item.aiDecision}`)}</Badge>
												{#if item.aiConfidence !== null}
													<span class="text-xs text-muted-foreground">
														{$t('admin.moderation.review.confidence', {
															values: { value: Math.round(item.aiConfidence * 100) }
														})}
													</span>
												{/if}
												{#each item.aiCategories as category (category)}
													<Badge variant="secondary" class="text-xs">{categoryLabel(category)}</Badge>
												{/each}
											</div>
										</TableCell>
										<TableCell>
											<Badge variant={item.humanDecision === 'Approved' ? 'default' : 'destructive'}>
												{$t(`admin.moderation.human.${item.humanDecision}`)}
											</Badge>
										</TableCell>
										<TableCell class="max-w-md text-sm text-muted-foreground">
											{item.aiReasonForAdmin ?? '—'}
										</TableCell>
										<TableCell class="whitespace-nowrap text-sm text-muted-foreground">
											{formatDateTime(item.reviewedAt, $locale ?? 'sv')}
										</TableCell>
									</TableRow>
								{/each}
							</TableBody>
						</Table>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
