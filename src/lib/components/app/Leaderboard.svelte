<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { page } from '$app/state';
	import { loginUrl } from '$lib/utils/redirect';
	import { getQuizLeaderboard, type QuizLeaderboard, type QuizScoreResult } from '$lib/api/leaderboard';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Trophy, Medal } from '@lucide/svelte';

	interface Props {
		quizId: string;
		/** The score just submitted from the results page, if any. */
		myResult?: QuizScoreResult | null;
		/** Change this value to reload the list (e.g. after submitting a score). */
		refreshKey?: number;
	}

	let { quizId, myResult = null, refreshKey = 0 }: Props = $props();

	let board = $state<QuizLeaderboard | null>(null);
	let isLoading = $state(true);
	let failed = $state(false);

	$effect(() => {
		void refreshKey;
		const id = quizId;
		let cancelled = false;
		isLoading = true;
		failed = false;
		getQuizLeaderboard(id).then((result) => {
			if (cancelled) return;
			if (result.success) {
				board = result.data;
			} else {
				failed = true;
			}
			isLoading = false;
		});
		return () => {
			cancelled = true;
		};
	});

	const meOutsideTop = $derived(
		board?.me && !board.entries.some((e) => e.isCurrentUser) ? board.me : null
	);

	function medalClass(rank: number): string {
		if (rank === 1) return 'text-amber-500';
		if (rank === 2) return 'text-slate-400';
		if (rank === 3) return 'text-orange-700 dark:text-orange-400';
		return 'text-muted-foreground';
	}
</script>

<Card.Root>
	<Card.Header class="pb-3">
		<Card.Title class="flex items-center gap-2 text-lg">
			<Trophy class="h-5 w-5 text-primary" aria-hidden="true" />
			{$t('leaderboard.title')}
		</Card.Title>
		{#if board && board.totalPlayers > 0}
			<Card.Description>{$t('leaderboard.players', { values: { count: board.totalPlayers } })}</Card.Description>
		{/if}
	</Card.Header>
	<Card.Content class="space-y-3">
		{#if myResult?.isPersonalBest && myResult.listed}
			<p class="rounded-md bg-primary/10 px-3 py-2 text-sm font-medium text-primary">{$t('leaderboard.personalBest')}</p>
		{/if}

		{#if isLoading && !board}
			<div class="space-y-2" aria-busy="true">
				{#each Array(3) as _}
					<Skeleton class="h-9 w-full" />
				{/each}
			</div>
		{:else if failed}
			<p class="text-sm text-muted-foreground" role="alert">{$t('leaderboard.error')}</p>
		{:else if board}
			{#if board.entries.length === 0}
				<p class="text-sm text-muted-foreground">{$t('leaderboard.empty')}</p>
			{:else}
				<ol class="space-y-1">
					{#each board.entries as entry (entry.rank + entry.displayName)}
						<li
							class="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm {entry.isCurrentUser ? 'bg-primary/10 font-semibold' : ''}"
						>
							<span class="flex w-8 items-center gap-0.5 tabular-nums {medalClass(entry.rank)}" aria-label={$t('leaderboard.rankLabel', { values: { rank: entry.rank } })}>
								{#if entry.rank <= 3}<Medal class="h-4 w-4" aria-hidden="true" />{/if}{entry.rank}
							</span>
							<span class="min-w-0 flex-1 truncate">
								{entry.displayName}
								{#if entry.isCurrentUser}<span class="text-xs text-muted-foreground">({$t('leaderboard.you')})</span>{/if}
							</span>
							<span class="tabular-nums text-muted-foreground">
								{$t('leaderboard.points', { values: { points: entry.points, max: entry.maxPoints } })}
							</span>
						</li>
					{/each}
				</ol>
			{/if}

			{#if meOutsideTop}
				<p class="border-t pt-3 text-sm font-medium">
					{$t('leaderboard.yourRank', { values: { rank: meOutsideTop.rank } })}
					<span class="text-muted-foreground">
						· {$t('leaderboard.points', { values: { points: meOutsideTop.points, max: meOutsideTop.maxPoints } })}
					</span>
				</p>
			{/if}

			{#if !auth.isAuthenticated}
				{#if myResult}
					<p class="border-t pt-3 text-sm text-muted-foreground">
						{$t('leaderboard.wouldRank', {
							values: { points: myResult.points, max: myResult.maxPoints, rank: myResult.rank }
						})}
					</p>
				{/if}
				<a href={loginUrl(page.url.pathname + page.url.search)} class="inline-block text-sm font-medium text-primary underline">
					{$t('leaderboard.loginPrompt')}
				</a>
			{/if}
		{/if}
	</Card.Content>
</Card.Root>
