<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { trackFunnel } from '$lib/analytics';
	import { getQuiz, submitQuizForApproval } from '$lib/api/quizzes';
	import { translateError } from '$lib/utils/translate-error';
	import { estimateGuestMinutes, estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import type { PublicationStatus, Quiz } from '$lib/types/api';
	import ErrorState, { errorKindFromCode } from '$lib/components/app/ErrorState.svelte';
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import ShareLinkPanel from '$lib/components/app/ShareLinkPanel.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { toast } from 'svelte-sonner';
	import { Tv, User, Share2, Pencil, Music, Clock, ChevronRight, Loader2, Send, Hourglass, PartyPopper } from '@lucide/svelte';

	const quizId = $derived(page.params.id ?? '');

	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let errorMessage = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	let shareOpen = $state(false);
	let isSubmitting = $state(false);

	const songCount = $derived(quiz?.sections.reduce((sum, s) => sum + s.questions.length, 0) ?? 0);
	const styleKey = $derived(
		quiz?.style === 'Festive' ? 'festive' : quiz?.style === 'Nerdy' ? 'nerdy' : quiz?.style === 'Classic' ? 'classic' : null
	);
	const isPublished = $derived(quiz?.publicationStatus === 'Approved');
	const shareUrl = $derived(quiz && typeof window !== 'undefined' ? `${window.location.origin}/quiz/${quiz.id}` : '');
	// "Ditt quiz är klart!" only right after generation; reopened later (e.g. via Dela) it's just the quiz.
	const isFresh = $derived.by(() => {
		if (page.url.searchParams.get('share') === '1') return false;
		const created = quiz?.createdAt ? Date.parse(quiz.createdAt) : NaN;
		return Number.isNaN(created) || Date.now() - created < 15 * 60 * 1000;
	});

	onMount(load);

	async function load() {
		isLoading = true;
		errorMessage = null;
		const result = await getQuiz(quizId);
		if (result.success) {
			quiz = result.data;
			trackFunnel('next_step_view');
			// "Dela" in the quiz list lands here so drafts get the review explanation.
			if (page.url.searchParams.get('share') === '1') openShare();
		} else {
			errorMessage = translateError(result.error);
			errorCode = result.error.code;
		}
		isLoading = false;
	}

	function openShare() {
		shareOpen = true;
		trackFunnel('share', { published: isPublished });
	}

	async function submitForReview() {
		if (!quiz) return;
		isSubmitting = true;
		const result = await submitQuizForApproval(quiz.id);
		if (result.success) {
			quiz.publicationStatus = result.data.publicationStatus as PublicationStatus;
			toast.success($t('quizDetail.actions.submitted'));
		} else {
			toast.error($t('quizDetail.actions.submitError'), { description: translateError(result.error) });
		}
		isSubmitting = false;
	}
</script>

<svelte:head>
	<title>{quiz ? $t(isFresh ? 'flow.ready.pageTitle' : 'flow.ready.pageTitleLater', { values: { title: quiz.title } }) : $t('flow.ready.pageTitleLoading')}</title>
</svelte:head>

<div class="container max-w-3xl py-8 md:py-12">
	{#if isLoading}
		<div class="space-y-6">
			<div class="flex items-center gap-4">
				<Skeleton class="size-24 rounded-xl" />
				<div class="flex-1 space-y-2">
					<Skeleton class="h-8 w-3/4" />
					<Skeleton class="h-4 w-1/2" />
				</div>
			</div>
			<Skeleton class="h-28 w-full" />
			<Skeleton class="h-20 w-full" />
			<Skeleton class="h-20 w-full" />
		</div>
	{:else if errorMessage || !quiz}
		<ErrorState
			kind={errorKindFromCode(errorCode ?? 'Quiz.NotFound')}
			message={errorMessage}
			onRetry={load}
			backHref="/quizzes"
			backLabel={$t('flow.ready.backToQuizzes')}
		/>
	{:else}
		<div class="space-y-8">
			<!-- Quiz summary -->
			<div class="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
				{#if quiz.coverImageThumbUrl || quiz.coverImageUrl}
					<img
						src={quiz.coverImageThumbUrl ?? quiz.coverImageUrl}
						alt=""
						class="size-28 shrink-0 rounded-xl object-cover shadow-sm"
					/>
				{:else}
					<div class="flex size-28 shrink-0 items-center justify-center rounded-xl bg-primary/15">
						<Music class="size-12 text-primary" />
					</div>
				{/if}
				<div class="min-w-0 space-y-2">
					<p class="text-sm font-semibold uppercase tracking-wider text-primary">{isFresh ? $t('flow.ready.eyebrow') : $t('flow.ready.eyebrowLater')}</p>
					<h1 class="text-2xl font-bold tracking-tight md:text-3xl">{quiz.title}</h1>
					<div class="flex flex-wrap justify-center gap-2 sm:justify-start">
						<Badge variant="secondary">
							{quiz.kind === 'Trivia' ? $t('mc.questionCount', { values: { count: songCount } }) : $t('quizLength.songs', { values: { count: songCount } })}
						</Badge>
						{#if quiz.kind === 'Trivia'}
							<Badge variant="outline">{$t('trivia.badge')}</Badge>
						{/if}
						{#if styleKey}
							<Badge variant="outline">{$t(`quizStyle.${styleKey}.name`)}</Badge>
						{/if}
						<Badge variant="outline" class="gap-1">
							<Clock class="size-3" />
							{$t('quizLength.playTime', {
								values: { solo: estimateSoloMinutes(songCount), guests: estimateGuestMinutes(songCount) }
							})}
						</Badge>
					</div>
				</div>
			</div>

			<div class="space-y-3">
				<h2 class="text-lg font-semibold">{$t('flow.ready.question')}</h2>

				<!-- Recommended: big screen + phones -->
				<a
					href="/host/{quiz.id}?mode=phones"
					class="group flex items-center gap-4 rounded-2xl border-2 border-primary bg-primary/5 p-5 transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<div class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
						<Tv class="size-7" />
					</div>
					<div class="min-w-0 flex-1">
						<Badge class="mb-1">{$t('flow.ready.recommended')}</Badge>
						<p class="text-lg font-semibold leading-tight">{$t('flow.ready.hostTitle')}</p>
						<p class="text-sm text-muted-foreground">{$t('flow.ready.hostBody')}</p>
					</div>
					<ChevronRight class="size-6 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
				</a>

				<a
					href="/play/{quiz.id}?start=1"
					onclick={() => trackFunnel('play_solo', { source: 'ready', mode: quiz?.kind === 'Trivia' ? 'Trivia' : 'Classic' })}
					class="group flex items-center gap-4 rounded-2xl border-2 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<div class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted">
						<User class="size-7 text-primary" />
					</div>
					<div class="min-w-0 flex-1">
						<p class="text-lg font-semibold leading-tight">{$t('flow.ready.soloTitle')}</p>
						<p class="text-sm text-muted-foreground">{$t('flow.ready.soloBody')}</p>
					</div>
					<ChevronRight class="size-6 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
				</a>

				{#if quiz.kind !== 'Trivia'}
					<!-- Party: the same songs as multiple choice, fastest right answer wins -->
					<a
						href="/host/{quiz.id}?mode=phones&play=party"
						class="group flex items-center gap-4 rounded-2xl border-2 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<div class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted">
							<PartyPopper class="size-7 text-primary" />
						</div>
						<div class="min-w-0 flex-1">
							<p class="text-lg font-semibold leading-tight">{$t('mc.ready.partyTitle')}</p>
							<p class="text-sm text-muted-foreground">{$t('mc.ready.partyBody')}</p>
						</div>
						<ChevronRight class="size-6 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
					</a>
				{/if}

				<button
					type="button"
					onclick={openShare}
					class="group flex w-full items-center gap-4 rounded-2xl border-2 p-5 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<div class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted">
						<Share2 class="size-7 text-primary" />
					</div>
					<div class="min-w-0 flex-1">
						<p class="text-lg font-semibold leading-tight">{$t('flow.ready.shareTitle')}</p>
						<p class="text-sm text-muted-foreground">{$t('flow.ready.shareBody')}</p>
					</div>
					<ChevronRight class="size-6 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
				</button>
			</div>

			<div class="flex flex-col items-center gap-2 border-t pt-6 text-center">
				<Button variant="ghost" href="/quizzes/{quiz.id}">
					<Pencil class="mr-2 size-4" />
					{$t('flow.ready.edit')}
				</Button>
				<p class="text-xs text-muted-foreground">{$t('flow.ready.editHint')}</p>
			</div>
		</div>
	{/if}
</div>

<ResponsiveDialog
	bind:open={shareOpen}
	title={$t('flow.ready.shareTitle')}
	description={isPublished ? $t('quizzes.shareDialog.description') : $t('flow.ready.shareReviewIntro')}
>
	{#if isPublished}
		<ShareLinkPanel url={shareUrl} title={quiz?.title} />
	{:else if quiz?.publicationStatus === 'PendingApproval'}
		<div class="flex items-start gap-3 rounded-lg bg-muted/50 p-4 text-sm">
			<Hourglass class="mt-0.5 size-4 shrink-0 text-primary" />
			<p>{$t('flow.ready.sharePending')}</p>
		</div>
	{:else}
		<div class="space-y-3 text-sm">
			<p>{$t('flow.ready.shareReviewBody')}</p>
			<p class="text-muted-foreground">{$t('flow.ready.shareMeanwhile')}</p>
		</div>
	{/if}
	{#snippet footer()}
		<Button variant="outline" onclick={() => (shareOpen = false)}>{$t('common.close')}</Button>
		{#if quiz && !isPublished && quiz.publicationStatus !== 'PendingApproval'}
			<Button onclick={submitForReview} disabled={isSubmitting}>
				{#if isSubmitting}<Loader2 class="mr-2 size-4 animate-spin" />{:else}<Send class="mr-2 size-4" />{/if}
				{$t('flow.ready.submitForReview')}
			</Button>
		{/if}
	{/snippet}
</ResponsiveDialog>
