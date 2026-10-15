<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { getModerationOverview } from '$lib/api/moderation';
	import type { ModerationOverview } from '$lib/types/moderation';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import StatCard from '$lib/components/admin/StatCard.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import * as Empty from '$lib/components/ui/empty';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Progress } from '$lib/components/ui/progress';
	import { Bot, CircleCheck, ListFilter, RefreshCw, ScanSearch, ShieldCheck, ThumbsDown, UserRound } from '@lucide/svelte';

	const PERIODS = ['7', '30', '90'];
	const query = createUrlQuery({ days: '30' });
	const days = $derived(PERIODS.includes(query.get('days')) ? Number(query.get('days')) : 30);

	let overview = $state<ModerationOverview | null>(null);
	let isLoading = $state(true);
	let loadFailed = $state(false);
	let requestId = 0;

	async function load(period: number) {
		const id = ++requestId;
		isLoading = true;
		loadFailed = false;
		const result = await getModerationOverview(period);
		if (id !== requestId) return;
		if (result.success) overview = result.data;
		else loadFailed = true;
		isLoading = false;
	}

	$effect(() => {
		void load(days);
	});

	const lang = $derived($locale ?? 'sv');

	function categoryLabel(category: string): string {
		const key = `admin.moderation.category.${category}`;
		const label = $t(key);
		return label === key ? category : label;
	}

	const modeTone = { Off: 'neutral', Shadow: 'info', Auto: 'success' } as const;
</script>

<PageHeader title={$t('admin.moderation.title')} description={$t('admin.moderation.description')}>
	{#snippet actions()}
		<ToggleGroup.Root
			type="single"
			variant="outline"
			size="sm"
			value={String(days)}
			onValueChange={(value) => value && query.set({ days: value })}
			aria-label={$t('admin.moderation.period.label')}
		>
			{#each PERIODS as period (period)}
				<ToggleGroup.Item value={period} class="px-3 data-[state=on]:bg-accent data-[state=on]:font-semibold">
					{$t('admin.moderation.period.days', { values: { days: period } })}
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
		<Button variant="outline" size="sm" href="/admin/moderation/terms">
			<ListFilter class="size-4" aria-hidden="true" />{$t('admin.moderation.manageTerms')}
		</Button>
	{/snippet}
</PageHeader>

{#if isLoading && !overview}
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		{#each Array(4) as _, i (i)}<Skeleton class="h-32 rounded-xl" />{/each}
	</div>
{:else if loadFailed && !overview}
	<Card.Root>
		<Card.Content>
			<Empty.Root>
				<Empty.Header><Empty.Title>{$t('admin.moderation.loadError')}</Empty.Title></Empty.Header>
				<Empty.Content>
					<Button variant="outline" onclick={() => load(days)}>
						<RefreshCw class="size-4" aria-hidden="true" />{$t('common.tryAgain')}
					</Button>
				</Empty.Content>
			</Empty.Root>
		</Card.Content>
	</Card.Root>
{:else if overview}
	<!-- Mode -->
	<Card.Root class="mb-4">
		<Card.Header>
			<div class="flex flex-wrap items-center gap-3">
				<span class="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<ShieldCheck class="size-4" aria-hidden="true" />
				</span>
				<div class="space-y-1">
					<Card.Title class="flex items-center gap-2">
						{$t('admin.moderation.mode.label')}
						<StatusDot tone={modeTone[overview.mode]}>{$t(`admin.moderation.mode.${overview.mode}`)}</StatusDot>
					</Card.Title>
					<Card.Description>{$t(`admin.moderation.mode.${overview.mode}Explanation`)}</Card.Description>
				</div>
			</div>
		</Card.Header>
		<Card.Content>
			<dl class="grid gap-4 text-sm sm:grid-cols-3">
				<div class="rounded-lg border p-3">
					<dt class="text-xs text-muted-foreground">{$t('admin.moderation.settings.threshold')}</dt>
					<dd class="text-lg font-semibold tabular-nums">{Math.round(overview.autoApproveMinConfidence * 100)} %</dd>
				</div>
				<div class="rounded-lg border p-3">
					<dt class="text-xs text-muted-foreground">{$t('admin.moderation.settings.model')}</dt>
					<dd class="font-medium break-all">{overview.modelName}</dd>
				</div>
				<div class="rounded-lg border p-3">
					<dt class="text-xs text-muted-foreground">{$t('admin.moderation.settings.wordList')}</dt>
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

	<!-- Stats -->
	<section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy={isLoading}>
		<StatCard label={$t('admin.moderation.stats.reviews')} value={String(overview.reviewsInPeriod)} icon={ScanSearch} />
		<StatCard label={$t('admin.moderation.stats.wouldApprove')} value={String(overview.wouldApprove)} icon={CircleCheck} />
		<StatCard label={$t('admin.moderation.stats.wouldRequestChanges')} value={String(overview.wouldRequestChanges)} icon={ThumbsDown} />
		<StatCard label={$t('admin.moderation.stats.wouldLeaveForHuman')} value={String(overview.wouldLeaveForHuman)} icon={UserRound} />
	</section>

	<div class="mt-4 grid gap-4 lg:grid-cols-3">
		<!-- Agreement -->
		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('admin.moderation.stats.agreement')}</Card.Title>
				<Card.Description>{$t('admin.moderation.stats.agreementHelp')}</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-3">
				{#if overview.agreementRate !== null}
					<p class="text-4xl font-semibold tracking-tight tabular-nums">{Math.round(overview.agreementRate * 100)} %</p>
					<Progress value={Math.round(overview.agreementRate * 100)} aria-label={$t('admin.moderation.stats.agreement')} />
					<p class="text-sm text-muted-foreground">
						{$t('admin.moderation.stats.agreementDetail', {
							values: { agreements: overview.agreements, compared: overview.compared }
						})}
					</p>
				{:else}
					<p class="text-sm text-muted-foreground">{$t('admin.moderation.stats.agreementEmpty')}</p>
				{/if}
				{#if overview.deferredToHuman > 0}
					<p class="text-sm text-muted-foreground">
						{$t('admin.moderation.stats.deferred', { values: { count: overview.deferredToHuman } })}
					</p>
				{/if}
			</Card.Content>
		</Card.Root>

		<!-- Disagreements -->
		<Card.Root class="lg:col-span-2">
			<Card.Header>
				<Card.Title>{$t('admin.moderation.disagreements.title')}</Card.Title>
				<Card.Description>{$t('admin.moderation.disagreements.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if overview.disagreementList.length === 0}
					<Empty.Root class="border-0 p-4">
						<Empty.Header>
							<Empty.Media variant="icon"><Bot aria-hidden="true" /></Empty.Media>
							<Empty.Description>{$t('admin.moderation.disagreements.empty')}</Empty.Description>
						</Empty.Header>
					</Empty.Root>
				{:else}
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head>{$t('admin.moderation.disagreements.quiz')}</Table.Head>
								<Table.Head>{$t('admin.moderation.disagreements.ai')}</Table.Head>
								<Table.Head>{$t('admin.moderation.disagreements.you')}</Table.Head>
								<Table.Head class="hidden md:table-cell">{$t('admin.moderation.disagreements.reason')}</Table.Head>
								<Table.Head>{$t('admin.moderation.disagreements.date')}</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each overview.disagreementList as item (item.quizId)}
								<Table.Row>
									<Table.Cell>
										<a href={`/admin/quizzes?quiz=${item.quizId}`} class="font-medium hover:underline">{item.quizTitle}</a>
									</Table.Cell>
									<Table.Cell>
										<div class="flex flex-wrap items-center gap-1">
											<StatusDot tone="info">{$t(`admin.moderation.decision.${item.aiDecision}`)}</StatusDot>
											{#if item.aiConfidence !== null}
												<span class="text-xs text-muted-foreground">{Math.round(item.aiConfidence * 100)} %</span>
											{/if}
											{#each item.aiCategories as category (category)}
												<span class="text-xs text-muted-foreground">{categoryLabel(category)}</span>
											{/each}
										</div>
									</Table.Cell>
									<Table.Cell>
										<StatusDot tone={item.humanDecision === 'Approved' ? 'success' : 'danger'}>
											{$t(`admin.moderation.human.${item.humanDecision}`)}
										</StatusDot>
									</Table.Cell>
									<Table.Cell class="hidden max-w-sm text-sm whitespace-normal text-muted-foreground md:table-cell">
										{item.aiReasonForAdmin ?? '–'}
									</Table.Cell>
									<Table.Cell class="text-sm whitespace-nowrap text-muted-foreground">
										{formatDateTime(item.reviewedAt, lang)}
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
{/if}
