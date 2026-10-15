<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { getAdminStats } from '$lib/api/admin';
	import type { AdminStats } from '$lib/types/admin';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import StatCard from '$lib/components/admin/StatCard.svelte';
	import QuizStatusBadge from '$lib/components/admin/QuizStatusBadge.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import * as Card from '$lib/components/ui/card';
	import * as Chart from '$lib/components/ui/chart';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import * as Empty from '$lib/components/ui/empty';
	import * as Avatar from '$lib/components/ui/avatar';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { AreaChart, BarChart } from 'layerchart';
	import { scaleBand, scaleUtc } from 'd3-scale';
	import { curveMonotoneX } from 'd3-shape';
	import {
		Bot,
		ChevronRight,
		CircleCheck,
		Coins,
		FileText,
		Flag,
		Mail,
		Play,
		RefreshCw,
		ShieldCheck,
		UserPlus
	} from '@lucide/svelte';

	const PERIODS = ['7', '30', '90'];
	const query = createUrlQuery({ days: '30' });

	const days = $derived(PERIODS.includes(query.get('days')) ? Number(query.get('days')) : 30);

	let stats = $state<AdminStats | null>(null);
	let loading = $state(true);
	let failed = $state(false);
	let requestId = 0;

	async function load(period: number) {
		const id = ++requestId;
		loading = true;
		failed = false;
		const result = await getAdminStats(period);
		if (id !== requestId) return;
		if (result.success) stats = result.data;
		else failed = true;
		loading = false;
	}

	$effect(() => {
		void load(days);
	});

	const lang = $derived($locale ?? 'sv');
	const numberFormat = $derived(new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'sv-SE'));
	const currencyFormat = $derived(
		new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'sv-SE', {
			style: 'currency',
			currency: 'SEK',
			maximumFractionDigits: 0
		})
	);
	const n = (value: number) => numberFormat.format(value);

	const chartData = $derived(
		(stats?.series ?? []).map((point) => ({
			...point,
			day: new Date(`${point.date}T00:00:00`)
		}))
	);

	const shortDate = (value: Date) =>
		value.toLocaleDateString(lang === 'en' ? 'en-GB' : 'sv-SE', { day: 'numeric', month: 'short' });
	const longDate = (value: Date) =>
		value.toLocaleDateString(lang === 'en' ? 'en-GB' : 'sv-SE', { weekday: 'short', day: 'numeric', month: 'long' });

	const activityConfig = $derived({
		plays: { label: $t('admin.dashboard.series.plays'), color: 'var(--chart-1)' },
		dailyPlayers: { label: $t('admin.dashboard.series.dailyPlayers'), color: 'var(--chart-2)' }
	} satisfies Chart.ChartConfig);

	const growthConfig = $derived({
		signups: { label: $t('admin.dashboard.series.signups'), color: 'var(--chart-1)' },
		quizzesCreated: { label: $t('admin.dashboard.series.quizzesCreated'), color: 'var(--chart-3)' }
	} satisfies Chart.ChartConfig);

	const tickCount = $derived(days <= 7 ? 7 : 6);

	const todos = $derived([
		{
			key: 'pendingReview',
			count: adminBadges.counts.pendingReview,
			href: '/admin/quizzes?status=PendingApproval',
			icon: ShieldCheck
		},
		{ key: 'openReports', count: adminBadges.counts.openReports, href: '/admin/reports', icon: Flag },
		{ key: 'unreadMessages', count: adminBadges.counts.unreadMessages, href: '/admin/messages', icon: Mail },
		{ key: 'moderationFlagged', count: adminBadges.counts.moderationFlagged, href: '/admin/moderation', icon: Bot }
	]);
	const openTodos = $derived(todos.filter((todo) => todo.count > 0));

	function initials(name: string): string {
		return name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase())
			.join('');
	}
</script>

<PageHeader title={$t('admin.dashboard.title')} description={$t('admin.dashboard.description')}>
	{#snippet actions()}
		<ToggleGroup.Root
			type="single"
			variant="outline"
			size="sm"
			value={String(days)}
			onValueChange={(value) => value && query.set({ days: value })}
			aria-label={$t('admin.dashboard.period')}
		>
			{#each PERIODS as period (period)}
				<ToggleGroup.Item value={period} class="px-3 data-[state=on]:bg-accent data-[state=on]:font-semibold">
					{$t('admin.dashboard.days', { values: { days: period } })}
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	{/snippet}
</PageHeader>

{#if failed && !stats}
	<Card.Root>
		<Card.Content>
			<Empty.Root>
				<Empty.Header>
					<Empty.Title>{$t('admin.dashboard.loadError')}</Empty.Title>
				</Empty.Header>
				<Empty.Content>
					<Button variant="outline" onclick={() => load(days)}>
						<RefreshCw class="size-4" aria-hidden="true" />{$t('common.tryAgain')}
					</Button>
				</Empty.Content>
			</Empty.Root>
		</Card.Content>
	</Card.Root>
{:else}
	<!-- KPIs -->
	<section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={$t('admin.dashboard.kpis')}>
		{#if !stats}
			{#each Array(4) as _, i (i)}
				<Skeleton class="h-36 rounded-xl" />
			{/each}
		{:else}
			<StatCard
				label={$t('admin.dashboard.kpi.signups')}
				value={n(stats.period.signups)}
				icon={UserPlus}
				current={stats.period.signups}
				previous={stats.period.previous.signups}
				hint={$t('admin.dashboard.kpi.signupsHint', {
					values: { total: n(stats.totals.users), verified: n(stats.totals.verifiedUsers) }
				})}
				href="/admin/users?sort=createdOnUtc&dir=desc"
			/>
			<StatCard
				label={$t('admin.dashboard.kpi.quizzes')}
				value={n(stats.period.quizzesCreated)}
				icon={FileText}
				current={stats.period.quizzesCreated}
				previous={stats.period.previous.quizzesCreated}
				hint={$t('admin.dashboard.kpi.quizzesHint', {
					values: { total: n(stats.totals.quizzes), published: n(stats.totals.publishedQuizzes) }
				})}
				href="/admin/quizzes"
			/>
			<StatCard
				label={$t('admin.dashboard.kpi.plays')}
				value={n(stats.period.plays)}
				icon={Play}
				current={stats.period.plays}
				previous={stats.period.previous.plays}
				hint={$t('admin.dashboard.kpi.playsHint', { values: { today: n(stats.totals.dailyPlayersToday) } })}
			/>
			<StatCard
				label={$t('admin.dashboard.kpi.revenue')}
				value={currencyFormat.format(stats.period.revenueSek)}
				icon={Coins}
				current={stats.period.revenueSek}
				previous={stats.period.previous.revenueSek}
				hint={$t('admin.dashboard.kpi.revenueHint', { values: { credits: n(stats.totals.creditsPurchased) } })}
			/>
		{/if}
	</section>

	<!-- Charts -->
	<section class="mt-4 grid gap-4 lg:grid-cols-7">
		<Card.Root class="lg:col-span-4">
			<Card.Header>
				<Card.Title>{$t('admin.dashboard.activity.title')}</Card.Title>
				<Card.Description>{$t('admin.dashboard.activity.description', { values: { days } })}</Card.Description>
			</Card.Header>
			<Card.Content class="px-2 sm:px-6">
				{#if !stats}
					<Skeleton class="h-64 w-full" />
				{:else}
					<Chart.Container config={activityConfig} class="aspect-auto h-64 w-full">
						<AreaChart
							data={chartData}
							x="day"
							xScale={scaleUtc()}
							series={[
								{ key: 'plays', label: activityConfig.plays.label, color: 'var(--color-plays)' },
								{ key: 'dailyPlayers', label: activityConfig.dailyPlayers.label, color: 'var(--color-dailyPlayers)' }
							]}
							legend
							props={{
								area: { curve: curveMonotoneX, 'fill-opacity': 0.25, line: { class: 'stroke-2' } },
								xAxis: { ticks: tickCount, format: shortDate },
								yAxis: { ticks: 4 }
							}}
						>
							{#snippet tooltip()}
								<Chart.Tooltip labelFormatter={longDate} indicator="line" />
							{/snippet}
						</AreaChart>
					</Chart.Container>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root class="lg:col-span-3">
			<Card.Header>
				<Card.Title>{$t('admin.dashboard.growth.title')}</Card.Title>
				<Card.Description>{$t('admin.dashboard.growth.description')}</Card.Description>
			</Card.Header>
			<Card.Content class="px-2 sm:px-6">
				{#if !stats}
					<Skeleton class="h-64 w-full" />
				{:else}
					<Chart.Container config={growthConfig} class="aspect-auto h-64 w-full">
						<BarChart
							data={chartData}
							x="day"
							xScale={scaleBand().padding(0.2)}
							series={[
								{ key: 'signups', label: growthConfig.signups.label, color: 'var(--color-signups)' },
								{
									key: 'quizzesCreated',
									label: growthConfig.quizzesCreated.label,
									color: 'var(--color-quizzesCreated)'
								}
							]}
							seriesLayout="stack"
							legend
							props={{
								bars: { stroke: 'none', radius: 2 },
								xAxis: {
									format: shortDate,
									ticks: (scale) => {
										const domain = scale.domain() as Date[];
										const step = Math.max(1, Math.ceil(domain.length / tickCount));
										return domain.filter((_, i) => i % step === 0);
									}
								},
								yAxis: { ticks: 4 }
							}}
						>
							{#snippet tooltip()}
								<Chart.Tooltip labelFormatter={longDate} />
							{/snippet}
						</BarChart>
					</Chart.Container>
				{/if}
			</Card.Content>
		</Card.Root>
	</section>

	<!-- To do + recent -->
	<section class="mt-4 grid gap-4 lg:grid-cols-3">
		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('admin.dashboard.todo.title')}</Card.Title>
				<Card.Description>{$t('admin.dashboard.todo.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if openTodos.length === 0}
					<Empty.Root class="border-0 p-4">
						<Empty.Header>
							<Empty.Media variant="icon"><CircleCheck aria-hidden="true" /></Empty.Media>
							<Empty.Title>{$t('admin.dashboard.todo.doneTitle')}</Empty.Title>
							<Empty.Description>{$t('admin.dashboard.todo.doneDescription')}</Empty.Description>
						</Empty.Header>
					</Empty.Root>
				{:else}
					<ul class="-mx-2 space-y-1">
						{#each openTodos as todo (todo.key)}
							<li>
								<a
									href={todo.href}
									class="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								>
									<span class="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
										<todo.icon class="size-4" aria-hidden="true" />
									</span>
									<span class="flex-1 text-sm">{$t(`admin.dashboard.todo.${todo.key}`, { values: { count: todo.count } })}</span>
									<span class="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">{todo.count}</span>
									<ChevronRight class="size-4 text-muted-foreground" aria-hidden="true" />
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('admin.dashboard.recentUsers')}</Card.Title>
				<Card.Action>
					<Button variant="ghost" size="sm" href="/admin/users?sort=createdOnUtc&dir=desc">{$t('admin.dashboard.showAll')}</Button>
				</Card.Action>
			</Card.Header>
			<Card.Content>
				{#if !stats}
					<div class="space-y-3">
						{#each Array(5) as _, i (i)}<Skeleton class="h-9 w-full" />{/each}
					</div>
				{:else if stats.recentUsers.length === 0}
					<p class="text-sm text-muted-foreground">{$t('admin.table.emptyTitle')}</p>
				{:else}
					<ul class="-mx-2 space-y-0.5">
						{#each stats.recentUsers as user (user.id)}
							<li>
								<a
									href={`/admin/users?user=${user.id}`}
									class="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								>
									<Avatar.Root class="size-8">
										<Avatar.Fallback class="text-xs">{initials(user.displayName)}</Avatar.Fallback>
									</Avatar.Root>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-medium">{user.displayName}</span>
										<span class="block truncate text-xs text-muted-foreground">{user.email}</span>
									</span>
									<span class="flex flex-col items-end gap-1">
										<span class="text-xs whitespace-nowrap text-muted-foreground">
											{formatRelativeTime(user.createdOnUtc, lang)}
										</span>
										{#if !user.emailVerified}
											<StatusDot tone="warning">{$t('admin.users.unverified')}</StatusDot>
										{/if}
									</span>
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('admin.dashboard.recentQuizzes')}</Card.Title>
				<Card.Action>
					<Button variant="ghost" size="sm" href="/admin/quizzes">{$t('admin.dashboard.showAll')}</Button>
				</Card.Action>
			</Card.Header>
			<Card.Content>
				{#if !stats}
					<div class="space-y-3">
						{#each Array(5) as _, i (i)}<Skeleton class="h-9 w-full" />{/each}
					</div>
				{:else if stats.recentQuizzes.length === 0}
					<p class="text-sm text-muted-foreground">{$t('admin.table.emptyTitle')}</p>
				{:else}
					<ul class="-mx-2 space-y-0.5">
						{#each stats.recentQuizzes as quiz (quiz.id)}
							<li>
								<a
									href={`/admin/quizzes?quiz=${quiz.id}`}
									class="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-medium">{quiz.title}</span>
										<span class="block truncate text-xs text-muted-foreground">
											{quiz.ownerDisplayName ?? $t('admin.quizzes.systemOwner')} · {formatRelativeTime(quiz.createdOnUtc, lang)}
										</span>
									</span>
									<QuizStatusBadge status={quiz.publicationStatus} />
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		</Card.Root>
	</section>
{/if}
