<script lang="ts">
	import { t } from '$lib/i18n';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import { Bot, ChevronDown, ChevronUp, Loader2, RefreshCw, TriangleAlert } from '@lucide/svelte';
	import { requestQuizModeration } from '$lib/api/moderation';
	import type { ModerationWordListHit, QuizModerationReview } from '$lib/types/moderation';

	interface Props {
		quizId: string;
		review: QuizModerationReview | undefined;
	}

	let { quizId, review }: Props = $props();

	let expanded = $state(false);
	let isRequesting = $state(false);

	const seriousCategories = ['hate', 'harassment_real_person', 'sexual', 'violence_glorification', 'self_harm'];

	const isSerious = $derived(
		!!review &&
			(review.wordListHits.length > 0 || review.aiCategories.some((c) => seriousCategories.includes(c)))
	);

	const verdictVariant = $derived.by((): 'default' | 'secondary' | 'destructive' | 'outline' => {
		if (!review) return 'outline';
		if (isSerious) return 'destructive';
		if (review.finalDecision === 'Approve') return 'default';
		if (review.finalDecision === 'RequestChanges') return 'outline';
		return 'secondary';
	});

	const detailsId = $derived(`moderation-details-${quizId}`);

	/** Splits a snippet around the matched text so it can be highlighted without {@html}. */
	function highlight(hit: ModerationWordListHit): { before: string; match: string; after: string } {
		const index = hit.snippet.indexOf(hit.matched);
		if (index < 0) return { before: hit.snippet, match: '', after: '' };
		return {
			before: hit.snippet.slice(0, index),
			match: hit.matched,
			after: hit.snippet.slice(index + hit.matched.length)
		};
	}

	function categoryLabel(category: string): string {
		const key = `admin.moderation.category.${category}`;
		const label = $t(key);
		return label === key ? category : label;
	}

	async function rerun() {
		isRequesting = true;
		const result = await requestQuizModeration(quizId);
		isRequesting = false;
		if (result.success) {
			toast.success($t('admin.moderation.review.rerunQueued'));
		} else {
			toast.error($t('admin.moderation.review.rerunFailed'));
		}
	}
</script>

<div class="mt-2 space-y-2 text-sm">
	<div class="flex flex-wrap items-center gap-2">
		<Bot class="h-4 w-4 text-muted-foreground" aria-hidden="true" />
		{#if review}
			<Badge variant={verdictVariant}>
				{#if isSerious}<TriangleAlert class="mr-1 h-3 w-3" aria-hidden="true" />{/if}
				{$t(`admin.moderation.decision.${review.finalDecision}`)}
			</Badge>
			{#if review.aiConfidence !== null}
				<span class="text-xs text-muted-foreground">
					{$t('admin.moderation.review.confidence', {
						values: { value: Math.round(review.aiConfidence * 100) }
					})}
				</span>
			{/if}
			{#each review.aiCategories as category (category)}
				<Badge variant="outline" class="text-xs">{categoryLabel(category)}</Badge>
			{/each}
			{#if review.wordListHits.length > 0}
				<Badge variant="destructive" class="text-xs">
					{$t('admin.moderation.review.wordListHits')}: {review.wordListHits.length}
				</Badge>
			{/if}
			<Button
				variant="ghost"
				size="sm"
				class="h-7 px-2"
				aria-expanded={expanded}
				aria-controls={detailsId}
				onclick={() => (expanded = !expanded)}
			>
				{#if expanded}
					<ChevronUp class="mr-1 h-3 w-3" aria-hidden="true" />
					{$t('admin.moderation.review.hideDetails')}
				{:else}
					<ChevronDown class="mr-1 h-3 w-3" aria-hidden="true" />
					{$t('admin.moderation.review.showDetails')}
				{/if}
			</Button>
		{:else}
			<span class="text-xs text-muted-foreground">{$t('admin.moderation.review.notReviewed')}</span>
		{/if}
		<Button variant="ghost" size="sm" class="h-7 px-2" onclick={rerun} disabled={isRequesting}>
			{#if isRequesting}
				<Loader2 class="mr-1 h-3 w-3 animate-spin" aria-hidden="true" />
			{:else}
				<RefreshCw class="mr-1 h-3 w-3" aria-hidden="true" />
			{/if}
			{$t('admin.moderation.review.rerun')}
		</Button>
	</div>

	{#if review && expanded}
		<div id={detailsId} class="space-y-3 rounded-md border bg-muted/30 p-3">
			<p class="text-xs text-muted-foreground">
				{$t('admin.moderation.review.appliedAction')}: {$t(`admin.moderation.action.${review.appliedAction}`)}
				· {$t(`admin.moderation.mode.${review.mode}`)}
				{#if review.modelName}· {review.modelName}{/if}
			</p>

			{#if review.aiError}
				<p class="text-destructive">
					{$t('admin.moderation.review.aiError', { values: { error: review.aiError } })}
				</p>
			{/if}

			{#if review.aiReasonForAdmin}
				<div>
					<p class="font-medium">{$t('admin.moderation.review.reason')}</p>
					<p class="text-muted-foreground">{review.aiReasonForAdmin}</p>
				</div>
			{/if}

			{#if review.aiFeedbackForUser}
				<div>
					<p class="font-medium">{$t('admin.moderation.review.feedbackForUser')}</p>
					<p class="text-muted-foreground">{review.aiFeedbackForUser}</p>
				</div>
			{/if}

			{#if review.deterministicIssues.length > 0}
				<div>
					<p class="font-medium">{$t('admin.moderation.review.structuralIssues')}</p>
					<ul class="list-inside list-disc text-muted-foreground">
						{#each review.deterministicIssues as issue (issue)}
							<li>{$t(`admin.moderation.issues.${issue}`)}</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if review.wordListHits.length > 0}
				<div>
					<p class="font-medium">{$t('admin.moderation.review.wordListHits')}</p>
					<ul class="space-y-1">
						{#each review.wordListHits as hit, i (i)}
							{@const parts = highlight(hit)}
							<li class="break-words">
								<Badge variant="outline" class="mr-1 text-xs">{categoryLabel(hit.category)}</Badge>
								<code class="text-xs text-muted-foreground">{hit.field}</code>:
								<span>{parts.before}<mark class="rounded bg-destructive/20 px-0.5 text-foreground">{parts.match}</mark>{parts.after}</span>
								{#if hit.inSongMetadata}
									<span class="text-xs text-muted-foreground">({$t('admin.moderation.review.inSong')})</span>
								{/if}
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	{/if}
</div>
