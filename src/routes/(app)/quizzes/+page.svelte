<script lang="ts">
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import { estimateGuestMinutes, estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import ShareLinkPanel from '$lib/components/app/ShareLinkPanel.svelte';
	import { onMount, onDestroy } from 'svelte';
	import { getQuizzes, deleteQuiz } from '$lib/api/quizzes';
	import { generations, phaseStep, ESTIMATED_GENERATION_SECONDS } from '$lib/stores/generations.svelte';
	import { t, locale } from '$lib/i18n';
	import { formatTime } from '$lib/utils/date-format';
	import type { Quiz } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import QuizStatusBadge from '$lib/components/app/QuizStatusBadge.svelte';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { goto } from '$app/navigation';
	import { Input } from '$lib/components/ui/input';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import {
		Trophy,
		Search,
		Plus,
		Trash2,
		Share2,
		Eye,
		Pencil,
		Loader2,
		Play,
		Music,
		Lightbulb,
		BarChart3,
		Tv,
		Ellipsis,
		PartyPopper,
		X
	} from '@lucide/svelte';

	let quizzes = $state<Quiz[]>([]);
	const pendingQuizzes = $derived(generations.pending);
	let isLoading = $state(true);
	let searchQuery = $state('');
	let shareDialogOpen = $state(false);
	let quizToShare = $state<Quiz | null>(null);

	// Parties are throwaway games (deleted after 30 days): they get their own small list below
	// instead of crowding the quizzes the user made.
	const ownQuizzes = $derived(quizzes.filter((quiz) => !quiz.isPartyOnly));
	const recentParties = $derived(quizzes.filter((quiz) => quiz.isPartyOnly).slice(0, 5));

	const filteredQuizzes = $derived(
		ownQuizzes.filter(
			(quiz) =>
				quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
				quiz.description.toLowerCase().includes(searchQuery.toLowerCase())
		)
	);

	const shareUrl = $derived(
		quizToShare ? `${window.location.origin}/quiz/${quizToShare.id}` : ''
	);

	// Generation polling lives in the shared store (it also drives the navbar badge and the
	// "quiz ready" toast). Here we just refresh the list in the background when one finishes.
	let unsubscribe: (() => void) | null = null;

	onMount(() => {
		loadQuizzes();
		generations.start();
		unsubscribe = generations.onFinished(() => loadQuizzes({ background: true }));
	});

	onDestroy(() => unsubscribe?.());

	async function loadQuizzes({ background = false }: { background?: boolean } = {}) {
		// Background refreshes keep the current list visible instead of flashing skeletons
		if (!background) isLoading = true;
		const result = await getQuizzes();
		if (result.success) {
			quizzes = result.data;
		} else if (!background) {
			toast.error($t('quizzes.toast.loadError'), { description: translateError(result.error) });
		}
		isLoading = false;
	}

	function elapsedSeconds(startedAt: string): number {
		return Math.max(0, Math.round((Date.now() - new Date(startedAt).getTime()) / 1000));
	}

	// Only public quizzes have a link others can open; private ones get the review explanation
	// on the quiz's "what next" screen.
	function share(quiz: Quiz) {
		if (quiz.publicationStatus !== 'Approved') {
			goto(`/quizzes/${quiz.id}/ready?share=1`);
			return;
		}
		quizToShare = quiz;
		shareDialogOpen = true;
	}

	async function remove(quiz: Quiz) {
		const confirmed = await askConfirm({
			title: $t('quizzes.deleteDialog.title'),
			description: $t('quizzes.deleteDialog.description', { values: { title: quiz.title } }),
			confirmLabel: $t('common.delete'),
			destructive: true
		});
		if (!confirmed) return;
		const result = await deleteQuiz(quiz.id);
		if (result.success) {
			quizzes = quizzes.filter((q) => q.id !== quiz.id);
			toast.success($t('quizzes.toast.deleted'));
		} else {
			toast.error($t('quizzes.toast.deleteError'), { description: translateError(result.error) });
		}
	}

	function getTotalQuestions(quiz: Quiz): number {
		return quiz.sections.reduce((total, section) => total + section.questions.length, 0);
	}
</script>

<svelte:head>
	<title>{$t('quizzes.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<!-- Header -->
	<div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('quizzes.title')}</h1>
			<p class="text-muted-foreground">
				{$t('quizzes.description')}
			</p>
		</div>
		<Button href="/skapa">
			<Plus class="mr-2 h-4 w-4" />
			{$t('quizzes.createButton')}
		</Button>
	</div>

	<!-- Search -->
	<div class="mb-6">
		<div class="relative max-w-sm">
			<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				type="search"
				placeholder={$t('quizzes.searchPlaceholder')}
				class="pl-9"
				bind:value={searchQuery}
				aria-label={$t('common.searchQuizzes')}
			/>
		</div>
	</div>

	<!-- Pending Quizzes -->
	{#if pendingQuizzes.length > 0}
		<div class="mb-6">
			<h2 class="text-lg font-semibold mb-3">{$t('quizzes.pending.title')}</h2>
			<p class="text-xs text-muted-foreground mb-3">{$t('quizzes.pending.refundNotice')}</p>
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each pendingQuizzes as pending (pending.quizId)}
					<Card.Root class="border-dashed border-2 bg-muted/30">
						<Card.Header>
							<Card.Title class="flex items-center gap-2">
								<Loader2 class="h-4 w-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
								{#if pending.phase === 'ProcessingSongs'}
									{$t('quizzes.pending.processingSongs')}
								{:else if pending.phase === 'GeneratingQuiz'}
									{$t('quizzes.pending.generatingQuiz')}
								{:else}
									{$t('quizzes.pending.queued')}
								{/if}
							</Card.Title>
							<Card.Description>
								{$t('quizzes.pending.description')}
							</Card.Description>
						</Card.Header>
						<Card.Content class="space-y-3">
							{@const step = phaseStep(pending.phase)}
							{@const remaining = Math.max(0, ESTIMATED_GENERATION_SECONDS - elapsedSeconds(pending.startedAt))}
							<ol class="space-y-1.5 text-sm" aria-label={$t('ux.generation.stepsLabel')}>
								{#each [1, 2, 3] as n (n)}
									<li class="flex items-center gap-2 {n === step ? 'font-medium text-foreground' : n < step ? 'text-primary' : 'text-muted-foreground'}">
										<span
											class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] {n < step
												? 'bg-primary text-primary-foreground'
												: n === step
													? 'border-2 border-primary'
													: 'border border-muted-foreground/40'}"
											aria-hidden="true">{n}</span
										>
										{$t(`ux.generation.step${n}`)}
										{#if n === step}<span class="sr-only">({$t('ux.generation.current')})</span>{/if}
									</li>
								{/each}
							</ol>
							<p class="text-xs text-muted-foreground">
								{remaining > 0
									? $t('ux.generation.estimate', { values: { minutes: Math.max(1, Math.ceil(remaining / 60)) } })
									: $t('ux.generation.almostDone')}
							</p>
							<Badge variant="secondary">
							{$t('quizzes.pending.startedAt', { 
								values: { time: formatTime(pending.startedAt, $locale ?? 'sv') } 
							})}
							</Badge>
						</Card.Content>
					</Card.Root>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Content -->
	{#if isLoading}
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each Array(6) as _}
				<Card.Root>
					<Card.Header>
						<Skeleton class="h-5 w-3/4" />
						<Skeleton class="h-4 w-full" />
					</Card.Header>
					<Card.Content>
						<Skeleton class="h-4 w-24" />
					</Card.Content>
					<Card.Footer>
						<Skeleton class="h-9 w-full" />
					</Card.Footer>
				</Card.Root>
			{/each}
		</div>
	{:else if ownQuizzes.length === 0}
		<Card.Root>
			<Card.Content class="flex flex-col items-center justify-center py-16">
				<div class="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
					<Trophy class="h-8 w-8 text-muted-foreground" />
				</div>
				<h3 class="text-lg font-semibold">{$t('quizzes.empty.title')}</h3>
				<p class="text-muted-foreground text-center max-w-sm mt-1">
					{$t('quizzes.empty.description')}
				</p>
				<Button class="mt-4" href="/skapa">
					<Plus class="mr-2 h-4 w-4" />
					{$t('quizzes.empty.button')}
				</Button>
			</Card.Content>
		</Card.Root>
	{:else if filteredQuizzes.length === 0}
		<Card.Root>
			<Card.Content class="flex flex-col items-center justify-center py-16">
				<Search class="h-8 w-8 text-muted-foreground mb-4" />
				<h3 class="text-lg font-semibold">{$t('quizzes.noResults.title')}</h3>
				<p class="text-muted-foreground">
					{$t('quizzes.noResults.description')}
				</p>
			</Card.Content>
		</Card.Root>
	{:else}
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each filteredQuizzes as quiz (quiz.id)}
				<Card.Root class="flex flex-col overflow-hidden pt-0">
					<!-- Cover Image Thumbnail -->
					<div class="relative w-full overflow-hidden bg-muted {quiz.coverImageThumbUrl ? 'aspect-[16/9]' : 'h-24'}">
						{#if quiz.coverImageThumbUrl}
							<img
								src={quiz.coverImageThumbUrl}
								alt={quiz.title}
								class="h-full w-full object-cover"
								loading="lazy"
							/>
							{#if quiz.coverImageAuthor && quiz.coverImageAuthorUrl}
								<div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-1.5">
									<p class="text-[10px] text-white/80">
										{$t('common.photoBy')}
										<a
											href="{quiz.coverImageAuthorUrl}?utm_source=quizlas&utm_medium=referral"
											target="_blank"
											rel="noopener noreferrer"
											class="underline hover:text-white"
										>
											{quiz.coverImageAuthor}
										</a>
										{$t('common.onUnsplash')}
									</p>
								</div>
							{/if}
						{:else}
							<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
								{#if quiz.kind === 'Trivia'}
									<Lightbulb class="h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
								{:else}
									<Music class="h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
								{/if}
							</div>
						{/if}
					</div>
					<Card.Header>
						<Card.Title class="line-clamp-1">{quiz.title}</Card.Title>
						<Card.Description class="line-clamp-2">
							{quiz.description}
						</Card.Description>
					</Card.Header>
					<Card.Content class="flex-1">
						<div class="flex flex-wrap items-center gap-2">
							<QuizStatusBadge status={quiz.publicationStatus} />
							<Badge variant="outline">
								{$t(quiz?.kind === 'Trivia' ? 'mc.questionCount' : 'ux.quizPage.songs', { values: { count: getTotalQuestions(quiz) } })}
							</Badge>
							{#if getTotalQuestions(quiz) > 0}
								<Badge variant="outline">
									{$t('quizLength.soloShort', { values: { solo: estimateSoloMinutes(getTotalQuestions(quiz)) } })}
								</Badge>
							{/if}
							{#if quiz.kind === 'Trivia'}
								<!-- Frågesport is always Nördigt, so show the kind instead of a style -->
								<Badge variant="outline">{$t('trivia.badge')}</Badge>
							{:else if quiz.style}
								<Badge variant="outline">{$t(`quizStyle.${quiz.style.toLowerCase()}.name`)}</Badge>
							{/if}
						</div>
					</Card.Content>
					<Card.Footer class="flex gap-2">
						<Button size="sm" class="flex-1 gap-1.5 px-2" href={`/play/${quiz.id}?start=1`}>
							<Play class="h-4 w-4" aria-hidden="true" />
							{$t('ux.quizPage.playSolo')}
						</Button>
						<Button variant="outline" size="sm" class="flex-1 gap-1.5 px-2" href={`/host/${quiz.id}`}>
							<Tv class="h-4 w-4" aria-hidden="true" />
							{$t('ux.quizPage.host')}
						</Button>
						<!-- Everything else lives in one menu so the two ways to play stand out -->
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props })}
									<Button {...props} variant="outline" size="icon" class="size-8 shrink-0 max-sm:size-10" aria-label={$t('quizzes.card.more')}>
										<Ellipsis class="h-4 w-4" />
									</Button>
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content align="end" class="w-48">
								<DropdownMenu.Item>
									{#snippet child({ props })}
										<a href={`/quizzes/${quiz.id}`} {...props}><Pencil aria-hidden="true" />{$t('quizzes.card.edit')}</a>
									{/snippet}
								</DropdownMenu.Item>
								<DropdownMenu.Item onclick={() => share(quiz)}>
									<Share2 aria-hidden="true" />{$t('common.shareButton')}
								</DropdownMenu.Item>
								<DropdownMenu.Item>
									{#snippet child({ props })}
										<a href={`/quiz/${quiz.id}?preview=1`} {...props}><Eye aria-hidden="true" />{$t('quizzes.card.publicPage')}</a>
									{/snippet}
								</DropdownMenu.Item>
								{#if quiz.publicationStatus === 'Approved'}
									<DropdownMenu.Item>
										{#snippet child({ props })}
											<a href={`/quizzes/${quiz.id}/analytics`} {...props}><BarChart3 aria-hidden="true" />{$t('quizDetail.actions.analytics')}</a>
										{/snippet}
									</DropdownMenu.Item>
								{/if}
								<DropdownMenu.Separator />
								<DropdownMenu.Item variant="destructive" onclick={() => remove(quiz)}>
									<Trash2 aria-hidden="true" />{$t('common.deleteButton')}
								</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</Card.Footer>
				</Card.Root>
			{/each}
		</div>
		<p class="mt-4 text-sm text-muted-foreground">
			{$t('quizzes.count', { values: { current: filteredQuizzes.length, total: ownQuizzes.length } })}
		</p>
	{/if}

	{#if !isLoading && recentParties.length > 0}
		<section class="mt-10" aria-labelledby="recent-parties-title">
			<div class="mb-3 flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 id="recent-parties-title" class="flex items-center gap-2 text-lg font-semibold">
						<PartyPopper class="size-5 text-primary" aria-hidden="true" />{$t('quizzes.parties.title')}
					</h2>
					<p class="text-sm text-muted-foreground">{$t('quizzes.parties.description')}</p>
				</div>
				<Button variant="link" size="sm" class="px-0" href="/party">{$t('quizzes.parties.newParty')}</Button>
			</div>
			<ul class="divide-y rounded-xl border">
				{#each recentParties as party (party.id)}
					<li class="flex items-center gap-3 px-3 py-2.5">
						<div class="min-w-0 flex-1">
							<p class="truncate font-medium">{party.title}</p>
							<p class="truncate text-sm text-muted-foreground">
								{[$t('ux.quizPage.songs', { values: { count: getTotalQuestions(party) } }), party.createdAt ? new Date(party.createdAt).toLocaleDateString($locale ?? 'sv') : null].filter(Boolean).join(' · ')}
							</p>
						</div>
						<Button size="sm" variant="outline" class="shrink-0 gap-1.5" href={`/host/${party.id}?mode=phones`}>
							<Play class="h-4 w-4" aria-hidden="true" />{$t('quizzes.parties.playAgain')}
						</Button>
						<Button
							size="icon"
							variant="ghost"
							class="size-8 shrink-0 max-sm:size-10"
							aria-label={$t('quizzes.parties.remove', { values: { title: party.title } })}
							onclick={() => remove(party)}
						>
							<X class="h-4 w-4" aria-hidden="true" />
						</Button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<!-- Share Dialog -->
<ResponsiveDialog
	bind:open={shareDialogOpen}
	title={$t('quizzes.shareDialog.title')}
	description={$t('quizzes.shareDialog.description')}
>
	<ShareLinkPanel url={shareUrl} title={quizToShare?.title} />
	{#snippet footer()}
			<Button variant="outline" onclick={() => (shareDialogOpen = false)}>
				{$t('common.close')}
			</Button>
			<Button href={`/quiz/${quizToShare?.id}?preview=1`} target="_blank">
				<Eye class="mr-2 h-4 w-4" />
				{$t('common.preview')}
			</Button>
	{/snippet}
</ResponsiveDialog>
