<script lang="ts">
	import PageNav from '$lib/components/app/PageNav.svelte';
	import Tip from '$lib/components/app/Tip.svelte';
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import {
		getAllQuizzes,
		approveQuiz,
		rejectQuiz,
		unpublishQuiz,
		regenerateCoverImage
	} from '$lib/api/admin';
	import { updateQuiz, deleteQuiz, getQuiz } from '$lib/api/quizzes';
	import type { AdminQuizSummary, PublicationStatus, UpdateQuizRequest } from '$lib/types/api';
	import type { QuizModerationReview } from '$lib/types/moderation';
	import { getLatestModerationReviews } from '$lib/api/moderation';
	import ModerationReviewSummary from '$lib/components/admin/ModerationReviewSummary.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Dialog from '$lib/components/ui/dialog';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/components/ui/table';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import {
		Search,
		Pencil,
		Trash2,
		Loader2,
		Check,
		X,
		Eye,
		EyeOff,
		ListFilter,
		FileText,
		Music,
		RefreshCw,
		ImageOff
	} from '@lucide/svelte';

	let quizzes = $state<AdminQuizSummary[]>([]);
	let isLoading = $state(true);
	// Latest automated moderation review per pending quiz, keyed by quiz id
	let moderationReviews = $state<Record<string, QuizModerationReview>>({});
	let searchQuery = $state('');
	let statusFilter = $state<PublicationStatus | ''>('');
	let page = $state(1);
	let pageSize = $state(20);
	let totalCount = $state(0);
	let totalPages = $state(0);

	// Debounce timer for search
	let searchTimer: ReturnType<typeof setTimeout> | null = null;

	// Edit modal state
	let editModalOpen = $state(false);
	let quizToEdit = $state<AdminQuizSummary | null>(null);
	let editTitle = $state('');
	let editDescription = $state('');
	let editDecisiveQuestion = $state('');
	let editDecisiveAnswer = $state('');
	let isEditing = $state(false);
	let isRegeneratingImage = $state(false);
	let editCoverImageThumbUrl = $state<string | null>(null);

	// Delete confirmation state
	let deleteModalOpen = $state(false);
	let quizToDelete = $state<AdminQuizSummary | null>(null);
	let isDeleting = $state(false);

	// Reject modal state
	let rejectModalOpen = $state(false);
	let quizToReject = $state<AdminQuizSummary | null>(null);
	let rejectionReason = $state('');
	let isRejecting = $state(false);

	// Inline action loading
	let actionLoadingId = $state<string | null>(null);

	const statusOptions: { value: PublicationStatus | ''; labelKey: string }[] = [
		{ value: '', labelKey: 'admin.quizzes.filter.all' },
		{ value: 'Draft', labelKey: 'admin.quizzes.filter.draft' },
		{ value: 'PendingApproval', labelKey: 'admin.quizzes.filter.pendingApproval' },
		{ value: 'Approved', labelKey: 'admin.quizzes.filter.approved' },
		{ value: 'Rejected', labelKey: 'admin.quizzes.filter.rejected' }
	];

	function getStatusVariant(
		status: PublicationStatus
	): 'default' | 'secondary' | 'destructive' | 'outline' {
		switch (status) {
			case 'Approved':
				return 'default';
			case 'PendingApproval':
				return 'secondary';
			case 'Rejected':
				return 'destructive';
			default:
				return 'outline';
		}
	}

	async function loadQuizzes() {
		isLoading = true;
		const result = await getAllQuizzes({
			page,
			pageSize,
			search: searchQuery.trim() || undefined,
			status: statusFilter || undefined
		});
		if (result.success) {
			quizzes = result.data.items;
			totalCount = result.data.totalCount;
			totalPages = result.data.totalPages;
			loadModerationReviews();
		} else {
			toast.error($t('admin.quizzes.toast.loadError'));
		}
		isLoading = false;
	}

	async function loadModerationReviews() {
		const pendingIds = quizzes.filter((q) => q.publicationStatus === 'PendingApproval').map((q) => q.id);
		if (pendingIds.length === 0) {
			moderationReviews = {};
			return;
		}
		const result = await getLatestModerationReviews(pendingIds);
		if (result.success) {
			moderationReviews = Object.fromEntries(result.data.map((r) => [r.quizId, r]));
		}
	}

	function handleSearchInput() {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => {
			page = 1;
			loadQuizzes();
		}, 300);
	}

	function handleStatusChange(newStatus: PublicationStatus | '') {
		statusFilter = newStatus;
		page = 1;
		loadQuizzes();
	}

	// --- Approve ---
	async function handleApprove(quiz: AdminQuizSummary) {
		actionLoadingId = quiz.id;
		const result = await approveQuiz(quiz.id);
		if (result.success) {
			toast.success($t('admin.quizzes.toast.approved', { values: { title: quiz.title } }));
			await loadQuizzes();
		} else {
		toast.error($t('admin.quizzes.toast.approveError'), {
			description: translateError(result.error)
		});
		}
		actionLoadingId = null;
	}

	// --- Reject ---
	function openRejectModal(quiz: AdminQuizSummary) {
		quizToReject = quiz;
		rejectionReason = '';
		rejectModalOpen = true;
	}

	async function handleReject() {
		if (!quizToReject || !rejectionReason.trim()) return;

		isRejecting = true;
		const result = await rejectQuiz(quizToReject.id, rejectionReason.trim());
		if (result.success) {
			toast.success(
				$t('admin.quizzes.toast.rejected', { values: { title: quizToReject.title } })
			);
			rejectModalOpen = false;
			await loadQuizzes();
		} else {
		toast.error($t('admin.quizzes.toast.rejectError'), {
			description: translateError(result.error)
		});
		}
		isRejecting = false;
	}

	// --- Unpublish ---
	async function handleUnpublish(quiz: AdminQuizSummary) {
		actionLoadingId = quiz.id;
		const result = await unpublishQuiz(quiz.id);
		if (result.success) {
			toast.success(
				$t('admin.quizzes.toast.unpublished', { values: { title: quiz.title } })
			);
			await loadQuizzes();
		} else {
		toast.error($t('admin.quizzes.toast.unpublishError'), {
			description: translateError(result.error)
		});
		}
		actionLoadingId = null;
	}

	// --- Edit ---
	let isLoadingEditData = $state(false);

	async function openEditModal(quiz: AdminQuizSummary) {
		quizToEdit = quiz;
		editTitle = quiz.title;
		editDescription = quiz.description;
		editDecisiveQuestion = '';
		editDecisiveAnswer = '';
		editCoverImageThumbUrl = quiz.coverImageThumbUrl ?? null;
		editModalOpen = true;

		// Fetch full quiz data to populate decisive question/answer
		isLoadingEditData = true;
		const result = await getQuiz(quiz.id);
		if (result.success) {
			editDecisiveQuestion = result.data.decisiveQuestion ?? '';
			editDecisiveAnswer = result.data.decisiveAnswer ?? '';
		} else {
			toast.error($t('admin.quizzes.toast.loadError'));
		}
		isLoadingEditData = false;
	}

	async function handleEdit() {
		if (!quizToEdit) return;

		isEditing = true;
		const data: UpdateQuizRequest = {
			title: editTitle.trim(),
			description: editDescription.trim(),
			decisiveQuestion: editDecisiveQuestion.trim(),
			decisiveAnswer: editDecisiveAnswer.trim()
		};
		const result = await updateQuiz(quizToEdit.id, data);
		if (result.success) {
			toast.success(
				$t('admin.quizzes.toast.updated', { values: { title: editTitle } })
			);
			editModalOpen = false;
			await loadQuizzes();
		} else {
		toast.error($t('admin.quizzes.toast.updateError'), {
			description: translateError(result.error)
		});
		}
		isEditing = false;
	}

	// --- Regenerate Cover Image ---
	async function handleRegenerateCoverImage() {
		if (!quizToEdit) return;

		isRegeneratingImage = true;
		const result = await regenerateCoverImage(quizToEdit.id);
		if (result.success) {
			editCoverImageThumbUrl = result.data.coverImageThumbUrl ?? null;
			toast.success($t('admin.quizzes.toast.coverImageRegenerated'));
			await loadQuizzes();
		} else {
		toast.error($t('admin.quizzes.toast.coverImageRegenerateError'), {
			description: translateError(result.error)
		});
		}
		isRegeneratingImage = false;
	}

	// --- Delete ---
	function openDeleteModal(quiz: AdminQuizSummary) {
		quizToDelete = quiz;
		deleteModalOpen = true;
	}

	async function handleDelete() {
		if (!quizToDelete) return;

		isDeleting = true;
		const result = await deleteQuiz(quizToDelete.id);
		if (result.success) {
			toast.success(
				$t('admin.quizzes.toast.deleted', { values: { title: quizToDelete.title } })
			);
			deleteModalOpen = false;
			await loadQuizzes();
		} else {
		toast.error($t('admin.quizzes.toast.deleteError'), {
			description: translateError(result.error)
		});
		}
		isDeleting = false;
	}

	onMount(loadQuizzes);
</script>

<svelte:head>
	<title>{$t('admin.quizzes.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.quizzes.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.quizzes.description')}</p>
		</div>
		<Button variant="outline" size="sm" href="/admin/moderation">
			{$t('admin.dashboard.links.moderation.title')}
		</Button>
	</div>

	<!-- Search & Filter -->
	<div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
		<div class="relative max-w-sm flex-1">
			<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				type="text"
				placeholder={$t('admin.quizzes.searchPlaceholder')}
				class="pl-9"
				bind:value={searchQuery}
				oninput={handleSearchInput}
			/>
		</div>
		<div class="flex items-center gap-2">
			<ListFilter class="h-4 w-4 text-muted-foreground" />
			{#each statusOptions as option}
				<Button
					variant={statusFilter === option.value ? 'default' : 'outline'}
					size="sm"
					onclick={() => handleStatusChange(option.value)}
				>
					{$t(option.labelKey)}
				</Button>
			{/each}
		</div>
	</div>

	<!-- Quizzes Table -->
	{#if isLoading}
		<div class="space-y-2">
			{#each Array(5) as _}
				<Skeleton class="h-12 w-full" />
			{/each}
		</div>
	{:else if quizzes.length === 0}
		<div class="py-12 text-center">
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<FileText class="h-8 w-8 text-muted-foreground" />
			</div>
			<p class="text-muted-foreground">
				{searchQuery || statusFilter
					? $t('admin.quizzes.noResults')
					: $t('admin.quizzes.empty')}
			</p>
		</div>
	{:else}
		<div class="mb-2 text-sm text-muted-foreground">
			{$t('admin.quizzes.showing', {
				values: { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, totalCount), total: totalCount }
			})}
		</div>
		<div class="rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead class="w-16"></TableHead>
						<TableHead>{$t('admin.quizzes.table.title')}</TableHead>
						<TableHead>{$t('admin.quizzes.table.owner')}</TableHead>
						<TableHead>{$t('admin.quizzes.table.status')}</TableHead>
						<TableHead class="text-center">{$t('admin.quizzes.table.sections')}</TableHead>
						<TableHead class="text-center">{$t('admin.quizzes.table.questions')}</TableHead>
						<TableHead>{$t('admin.quizzes.table.created')}</TableHead>
						<TableHead class="text-right">{$t('admin.quizzes.table.actions')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each quizzes as quiz (quiz.id)}
						<TableRow>
							<TableCell>
								<div class="h-10 w-10 overflow-hidden rounded bg-muted flex-shrink-0">
									{#if quiz.coverImageThumbUrl}
										<img
											src={quiz.coverImageThumbUrl}
											alt=""
											class="h-full w-full object-cover"
											loading="lazy"
										/>
									{:else}
										<div class="flex h-full w-full items-center justify-center">
											<Music class="h-4 w-4 text-muted-foreground/50" />
										</div>
									{/if}
								</div>
							</TableCell>
							<TableCell>
								<div class="flex flex-col">
									<span class="font-medium">{quiz.title}</span>
									<span class="text-sm text-muted-foreground line-clamp-1">
										{quiz.description}
									</span>
									{#if quiz.publicationStatus === 'PendingApproval'}
										<ModerationReviewSummary quizId={quiz.id} review={moderationReviews[quiz.id]} />
									{/if}
								</div>
							</TableCell>
							<TableCell>
								<div class="flex flex-col">
									<span class="text-sm font-medium">{quiz.ownerName}</span>
									{#if quiz.ownerEmail}
										<span class="text-xs text-muted-foreground">{quiz.ownerEmail}</span>
									{/if}
								</div>
							</TableCell>
							<TableCell>
								<Badge variant={getStatusVariant(quiz.publicationStatus)}>
									{$t(`admin.quizzes.status.${quiz.publicationStatus}`)}
								</Badge>
							</TableCell>
							<TableCell class="text-center">
								<Badge variant="secondary">{quiz.sectionCount}</Badge>
							</TableCell>
							<TableCell class="text-center">
								<Badge variant="outline">{quiz.questionCount}</Badge>
							</TableCell>
							<TableCell>
								<span class="text-sm text-muted-foreground">
									{formatDateTime(quiz.createdAt, $locale ?? 'sv')}
								</span>
							</TableCell>
							<TableCell class="text-right">
								<div class="flex items-center justify-end gap-1">
									<!-- Preview -->
									<Tip content={$t('admin.quizzes.actions.preview')}>
										<Button
											variant="ghost"
											size="sm"
											href={`/quiz/${quiz.id}?preview=1`}
											target="_blank"
										>
											<Eye class="h-4 w-4" />
										</Button>
									</Tip>

									<!-- Status-specific actions -->
									{#if quiz.publicationStatus === 'PendingApproval'}
										<Tip content={$t('admin.quizzes.actions.approve')}>
											<Button
												variant="outline"
												size="sm"
												onclick={() => handleApprove(quiz)}
												disabled={actionLoadingId === quiz.id}
											>
												{#if actionLoadingId === quiz.id}
													<Loader2 class="h-4 w-4 animate-spin" />
												{:else}
													<Check class="h-4 w-4" />
												{/if}
											</Button>
										</Tip>
										<Tip content={$t('admin.quizzes.actions.reject')}>
											<Button
												variant="outline"
												size="sm"
												onclick={() => openRejectModal(quiz)}
											>
												<X class="h-4 w-4" />
											</Button>
										</Tip>
									{:else if quiz.publicationStatus === 'Approved'}
										<Tip content={$t('admin.quizzes.actions.unpublish')}>
											<Button
												variant="outline"
												size="sm"
												onclick={() => handleUnpublish(quiz)}
												disabled={actionLoadingId === quiz.id}
											>
												{#if actionLoadingId === quiz.id}
													<Loader2 class="h-4 w-4 animate-spin" />
												{:else}
													<EyeOff class="h-4 w-4" />
												{/if}
											</Button>
										</Tip>
									{/if}

									<!-- Edit -->
									<Tip content={$t('admin.quizzes.actions.edit')}>
										<Button
											variant="ghost"
											size="sm"
											onclick={() => openEditModal(quiz)}
										>
											<Pencil class="h-4 w-4" />
										</Button>
									</Tip>

									<!-- Delete -->
									<Tip content={$t('admin.quizzes.actions.delete')}>
										<Button
											variant="ghost"
											size="sm"
											onclick={() => openDeleteModal(quiz)}
											class="text-destructive hover:text-destructive"
										>
											<Trash2 class="h-4 w-4" />
										</Button>
									</Tip>
								</div>
							</TableCell>
						</TableRow>
					{/each}
				</TableBody>
			</Table>
		</div>

		<!-- Pagination -->
		{#if totalPages > 1}
			<div class="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
				<p class="text-sm text-muted-foreground">
					{$t('admin.quizzes.pagination', {
						values: { current: page, total: totalPages, count: totalCount }
					})}
				</p>
				<PageNav
					class="mx-0 w-auto"
					{page}
					{totalPages}
					disabled={isLoading}
					onPageChange={(next) => {
						page = next;
						loadQuizzes();
					}}
				/>
			</div>
		{/if}
	{/if}
</div>

<!-- Edit Quiz Modal -->
<Dialog.Root bind:open={editModalOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.quizzes.editModal.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.quizzes.editModal.description')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<!-- Cover Image -->
			<div class="space-y-2">
				<Label>{$t('admin.quizzes.editModal.coverImage')}</Label>
				<div class="flex items-center gap-4">
					<div class="h-20 w-32 overflow-hidden rounded-md border bg-muted flex-shrink-0">
						{#if editCoverImageThumbUrl}
							<img
								src={editCoverImageThumbUrl}
								alt=""
								class="h-full w-full object-cover"
							/>
						{:else}
							<div class="flex h-full w-full flex-col items-center justify-center gap-1">
								<ImageOff class="h-5 w-5 text-muted-foreground/50" />
								<span class="text-[10px] text-muted-foreground">{$t('admin.quizzes.editModal.noCoverImage')}</span>
							</div>
						{/if}
					</div>
					<Button
						variant="outline"
						size="sm"
						onclick={handleRegenerateCoverImage}
						disabled={isRegeneratingImage}
					>
						{#if isRegeneratingImage}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" />
						{:else}
							<RefreshCw class="mr-2 h-4 w-4" />
						{/if}
						{$t('admin.quizzes.editModal.regenerateCoverImage')}
					</Button>
				</div>
			</div>

			<div class="space-y-2">
				<Label for="edit-quiz-title">{$t('admin.quizzes.editModal.titleLabel')}</Label>
				<Input id="edit-quiz-title" type="text" bind:value={editTitle} />
			</div>
			<div class="space-y-2">
				<Label for="edit-quiz-description">{$t('admin.quizzes.editModal.descriptionLabel')}</Label>
				<Textarea id="edit-quiz-description" bind:value={editDescription} />
			</div>
			<div class="space-y-2">
				<Label for="edit-quiz-decisive-q">{$t('admin.quizzes.editModal.decisiveQuestionLabel')}</Label>
				{#if isLoadingEditData}
					<Skeleton class="h-9 w-full" />
				{:else}
					<Input id="edit-quiz-decisive-q" type="text" bind:value={editDecisiveQuestion} />
				{/if}
			</div>
			<div class="space-y-2">
				<Label for="edit-quiz-decisive-a">{$t('admin.quizzes.editModal.decisiveAnswerLabel')}</Label>
				{#if isLoadingEditData}
					<Skeleton class="h-9 w-full" />
				{:else}
					<Input id="edit-quiz-decisive-a" type="text" bind:value={editDecisiveAnswer} />
				{/if}
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleEdit} disabled={isEditing || isLoadingEditData}>
				{#if isEditing}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.save')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Reject Quiz Modal -->
<Dialog.Root bind:open={rejectModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.quizzes.rejectModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if quizToReject}
					{$t('admin.quizzes.rejectModal.description', {
						values: { title: quizToReject.title }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="reject-reason">{$t('admin.quizzes.rejectModal.reasonLabel')}</Label>
				<Textarea
					id="reject-reason"
					placeholder={$t('admin.quizzes.rejectModal.reasonPlaceholder')}
					bind:value={rejectionReason}
				/>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (rejectModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button
				variant="destructive"
				onclick={handleReject}
				disabled={isRejecting || !rejectionReason.trim()}
			>
				{#if isRejecting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.quizzes.rejectModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Delete Quiz Modal -->
<Dialog.Root bind:open={deleteModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.quizzes.deleteModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if quizToDelete}
					{$t('admin.quizzes.deleteModal.description', {
						values: { title: quizToDelete.title }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="py-4">
			<p class="text-sm text-destructive">
				{$t('admin.quizzes.deleteModal.warning')}
			</p>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDelete} disabled={isDeleting}>
				{#if isDeleting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.quizzes.deleteModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
