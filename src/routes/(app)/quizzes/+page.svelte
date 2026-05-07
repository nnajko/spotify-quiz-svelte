<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { getQuizzes, deleteQuiz, getPendingQuizzes } from '$lib/api/quizzes';
	import { t, locale } from '$lib/i18n';
	import { formatTime } from '$lib/utils/date-format';
	import type { Quiz, PendingQuiz } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Dialog from '$lib/components/ui/dialog';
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
		Copy,
		Pencil,
		Loader2,
		Play,
		Music,
		BarChart3
	} from '@lucide/svelte';

	let quizzes = $state<Quiz[]>([]);
	let pendingQuizzes = $state<PendingQuiz[]>([]);
	let isLoading = $state(true);
	let searchQuery = $state('');
	let deleteDialogOpen = $state(false);
	let shareDialogOpen = $state(false);
	let quizToDelete = $state<Quiz | null>(null);
	let quizToShare = $state<Quiz | null>(null);
	let isDeleting = $state(false);
	let pollInterval: ReturnType<typeof setInterval> | null = null;

	const filteredQuizzes = $derived(
		quizzes.filter(
			(quiz) =>
				quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
				quiz.description.toLowerCase().includes(searchQuery.toLowerCase())
		)
	);

	const shareUrl = $derived(
		quizToShare ? `${window.location.origin}/quiz/${quizToShare.id}` : ''
	);

	onMount(async () => {
		await loadQuizzes();
		await loadPendingQuizzes();
		startPolling();
	});

	onDestroy(() => {
		stopPolling();
	});

	function startPolling() {
		// Poll every 5 seconds while there are pending quizzes
		pollInterval = setInterval(async () => {
			const previousPendingCount = pendingQuizzes.length;
			await loadPendingQuizzes();
			
			// If a pending quiz completed, refresh the quizzes list
			if (previousPendingCount > 0 && pendingQuizzes.length < previousPendingCount) {
				await loadQuizzes();
			}
			
			// Stop polling if no more pending quizzes
			if (pendingQuizzes.length === 0 && pollInterval) {
				stopPolling();
			}
		}, 5000);
	}

	function stopPolling() {
		if (pollInterval) {
			clearInterval(pollInterval);
			pollInterval = null;
		}
	}

	async function loadQuizzes() {
		isLoading = true;
		const result = await getQuizzes();
		if (result.success) {
			quizzes = result.data;
		} else {
			toast.error($t('quizzes.toast.loadError'), { description: translateError(result.error) });
		}
		isLoading = false;
	}

	async function loadPendingQuizzes() {
		const result = await getPendingQuizzes();
		if (result.success) {
			const hadPending = pendingQuizzes.length > 0;
			pendingQuizzes = result.data;
			
			// Start polling if we now have pending quizzes and weren't polling
			if (pendingQuizzes.length > 0 && !pollInterval) {
				startPolling();
			}
		}
	}

	function openDeleteDialog(quiz: Quiz) {
		quizToDelete = quiz;
		deleteDialogOpen = true;
	}

	function openShareDialog(quiz: Quiz) {
		quizToShare = quiz;
		shareDialogOpen = true;
	}

	async function confirmDelete() {
		if (!quizToDelete) return;
		isDeleting = true;

		const result = await deleteQuiz(quizToDelete.id);
		if (result.success) {
			quizzes = quizzes.filter((q) => q.id !== quizToDelete!.id);
			toast.success($t('quizzes.toast.deleted'));
			deleteDialogOpen = false;
		} else {
			toast.error($t('quizzes.toast.deleteError'), { description: translateError(result.error) });
		}

		isDeleting = false;
		quizToDelete = null;
	}

	async function copyShareUrl() {
		await navigator.clipboard.writeText(shareUrl);
		toast.success($t('quizzes.toast.linkCopied'));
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
		<Button href="/quizzes/new">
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
								<Loader2 class="h-4 w-4 animate-spin text-primary" />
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
						<Card.Content>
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
	{:else if quizzes.length === 0}
		<Card.Root>
			<Card.Content class="flex flex-col items-center justify-center py-16">
				<div class="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
					<Trophy class="h-8 w-8 text-muted-foreground" />
				</div>
				<h3 class="text-lg font-semibold">{$t('quizzes.empty.title')}</h3>
				<p class="text-muted-foreground text-center max-w-sm mt-1">
					{$t('quizzes.empty.description')}
				</p>
				<Button class="mt-4" href="/quizzes/new">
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
				<Card.Root class="flex flex-col overflow-hidden">
					<!-- Cover Image Thumbnail -->
					<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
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
								<Music class="h-8 w-8 text-muted-foreground/50" />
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
						<div class="flex flex-wrap gap-2">
							<Badge variant="secondary">
								{$t('quizzes.section', { values: { count: quiz.sections.length } })}
							</Badge>
							<Badge variant="outline">
								{$t('quizzes.question', { values: { count: getTotalQuestions(quiz) } })}
							</Badge>
						</div>
					</Card.Content>
					<Card.Footer class="flex flex-wrap gap-2">
						<Button variant="outline" size="sm" class="flex-1" href={`/quiz/${quiz.id}`}>
							<Play class="mr-2 h-4 w-4" />
							{$t('quizzes.card.play')}
						</Button>
						<Button variant="outline" size="sm" class="flex-1" href={`/quizzes/${quiz.id}`}>
							<Eye class="mr-2 h-4 w-4" />
							{$t('common.view')}
						</Button>
						{#if quiz.publicationStatus === 'Approved'}
							<Button
								variant="outline"
								size="icon"
								href={`/quizzes/${quiz.id}/analytics`}
								aria-label={$t('quizDetail.actions.analytics')}
								title={$t('quizDetail.actions.analytics')}
							>
								<BarChart3 class="h-4 w-4" />
							</Button>
						{/if}
						<Button variant="outline" size="icon" onclick={() => openShareDialog(quiz)} aria-label={$t('common.shareButton')}>
							<Share2 class="h-4 w-4" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							onclick={() => openDeleteDialog(quiz)}
							aria-label={$t('common.deleteButton')}
						>
							<Trash2 class="h-4 w-4 text-destructive" />
						</Button>
					</Card.Footer>
				</Card.Root>
			{/each}
		</div>
		<p class="mt-4 text-sm text-muted-foreground">
			{$t('quizzes.count', { values: { current: filteredQuizzes.length, total: quizzes.length } })}
		</p>
	{/if}
</div>

<!-- Delete Confirmation Dialog -->
<Dialog.Root bind:open={deleteDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizzes.deleteDialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizzes.deleteDialog.description', { values: { title: quizToDelete?.title } })}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteDialogOpen = false)} disabled={isDeleting}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={confirmDelete} disabled={isDeleting}>
				{#if isDeleting}
					{$t('common.deleting')}
				{:else}
					{$t('common.delete')}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Share Dialog -->
<Dialog.Root bind:open={shareDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizzes.shareDialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizzes.shareDialog.description')}
			</Dialog.Description>
		</Dialog.Header>
		<div class="flex items-center gap-2">
			<Input value={shareUrl} readonly class="flex-1" aria-label={$t('common.copyUrl')} />
			<Button variant="outline" size="icon" onclick={copyShareUrl} aria-label={$t('common.copyUrl')}>
				<Copy class="h-4 w-4" />
			</Button>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (shareDialogOpen = false)}>
				{$t('common.close')}
			</Button>
			<Button href={`/quiz/${quizToShare?.id}`} target="_blank">
				<Eye class="mr-2 h-4 w-4" />
				{$t('common.preview')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
