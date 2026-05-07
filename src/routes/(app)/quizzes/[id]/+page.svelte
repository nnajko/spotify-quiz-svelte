<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getQuiz, deleteQuiz, updateQuiz, submitQuizForApproval, withdrawQuizSubmission } from '$lib/api/quizzes';
	import {
		updateSection,
		deleteSection,
		addSectionToQuiz,
		reorderSections,
		addSpotifyTrackQuestion,
		reorderQuestions
	} from '$lib/api/sections';
	import { updateQuestion, deleteQuestion, regenerateQuestion } from '$lib/api/questions';
	import { getTags } from '$lib/api/tags';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import type { Quiz, PublicationStatus, Section, Question, Tag } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import * as Tabs from '$lib/components/ui/tabs';

	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import {
		ArrowLeft,
		Share2,
		Trash2,
		Copy,
		Eye,
		Trophy,
		Music,
		AlertCircle,
		Globe,
		Lock,
		Loader2,
		ExternalLink,
		Clock,
		Ban,
		Send,
		Undo2,
		Pencil,
		Plus,
		RotateCw,
		GripVertical
	} from '@lucide/svelte';

	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);
	let deleteDialogOpen = $state(false);
	let shareDialogOpen = $state(false);
	let isDeleting = $state(false);
	let isSubmitting = $state(false);
	let isWithdrawing = $state(false);

	// Edit dialog states
	let editQuizDialogOpen = $state(false);
	let editSectionDialogOpen = $state(false);
	let editQuestionDialogOpen = $state(false);
	let isUpdating = $state(false);

	// Edit form states
	let editQuizForm = $state({ title: '', description: '', decisiveQuestion: '', decisiveAnswer: '' });
	let editSectionForm = $state({ id: '', title: '', description: '' });
	let editQuestionForm = $state({ id: '', question: '', answer: '' });

	// Tag picker state for the edit-quiz dialog
	let availableTags = $state<Tag[]>([]);
	let editQuizSelectedTagIds = $state<Set<string>>(new Set());
	const MAX_TAGS = 8;

	const quizId = $derived(page.params.id);
	const shareUrl = $derived(
		quiz ? `${typeof window !== 'undefined' ? window.location.origin : ''}/quiz/${quiz.id}` : ''
	);
	const totalQuestions = $derived(
		quiz?.sections.reduce((sum, s) => sum + s.questions.length, 0) ?? 0
	);

	// Status derived values
	const isDraft = $derived(quiz?.publicationStatus === 'Draft');
	const isPending = $derived(quiz?.publicationStatus === 'PendingApproval');
	const isApproved = $derived(quiz?.publicationStatus === 'Approved');
	const isRejected = $derived(quiz?.publicationStatus === 'Rejected');
	
	// Owners can edit while draft or rejected; admins can edit any status (so they
	// can fix tags / metadata after approval).
	const canEdit = $derived(isDraft || isRejected || auth.isAdmin);

	onMount(async () => {
		await loadQuiz();
	});

	async function loadQuiz() {
		const id = page.params.id;
		if (!id) {
			error = $t('quizDetail.idNotFound');
			isLoading = false;
			return;
		}

		isLoading = true;
		const result = await getQuiz(id);

		if (result.success) {
			quiz = result.data;
		} else {
			error = translateError(result.error);
		}

		isLoading = false;
	}

	async function handleDelete() {
		if (!quiz) return;
		isDeleting = true;

		const result = await deleteQuiz(quiz.id);

		if (result.success) {
			toast.success($t('quizzes.toast.deleted'));
			goto('/quizzes');
		} else {
			toast.error($t('quizzes.toast.deleteError'), { description: translateError(result.error) });
		}

		isDeleting = false;
		deleteDialogOpen = false;
	}

	async function copyShareUrl() {
		await navigator.clipboard.writeText(shareUrl);
		toast.success($t('quizzes.toast.linkCopied'));
	}

	async function handleSubmitForApproval() {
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

	async function handleWithdrawSubmission() {
		if (!quiz) return;
		isWithdrawing = true;

		const result = await withdrawQuizSubmission(quiz.id);

		if (result.success) {
			quiz.publicationStatus = result.data.publicationStatus as PublicationStatus;
			toast.success($t('quizDetail.actions.withdrawn'));
		} else {
			toast.error($t('quizDetail.actions.withdrawError'), { description: translateError(result.error) });
		}

		isWithdrawing = false;
	}

	function getStatusBadgeVariant(status: PublicationStatus): 'default' | 'secondary' | 'outline' | 'destructive' {
		switch (status) {
			case 'Approved': return 'default';
			case 'PendingApproval': return 'secondary';
			case 'Rejected': return 'destructive';
			default: return 'outline';
		}
	}

	function getStatusIcon(status: PublicationStatus) {
		switch (status) {
			case 'Approved': return Globe;
			case 'PendingApproval': return Clock;
			case 'Rejected': return Ban;
			default: return Lock;
		}
	}

	// Edit Quiz
	async function openEditQuizDialog() {
		if (!quiz) return;
		editQuizForm = {
			title: quiz.title,
			description: quiz.description,
			decisiveQuestion: quiz.decisiveQuestion || '',
			decisiveAnswer: quiz.decisiveAnswer || ''
		};
		editQuizSelectedTagIds = new Set(quiz.tags?.map((t) => t.id) ?? []);
		editQuizDialogOpen = true;

		// Lazy-load tags only when the user actually opens the editor.
		if (availableTags.length === 0) {
			const result = await getTags();
			if (result.success) {
				availableTags = result.data;
			}
		}
	}

	function toggleEditQuizTag(tagId: string) {
		const next = new Set(editQuizSelectedTagIds);
		if (next.has(tagId)) {
			next.delete(tagId);
		} else if (next.size < MAX_TAGS) {
			next.add(tagId);
		}
		editQuizSelectedTagIds = next;
	}

	async function handleUpdateQuiz() {
		if (!quiz) return;
		isUpdating = true;

		const result = await updateQuiz(quiz.id, {
			title: editQuizForm.title,
			description: editQuizForm.description,
			decisiveQuestion: editQuizForm.decisiveQuestion,
			decisiveAnswer: editQuizForm.decisiveAnswer,
			tagIds: Array.from(editQuizSelectedTagIds)
		});

		if (result.success) {
			quiz.title = result.data.title;
			quiz.description = result.data.description;
			quiz.decisiveQuestion = result.data.decisiveQuestion;
			quiz.decisiveAnswer = result.data.decisiveAnswer;
			quiz.tags = result.data.tags;
			toast.success($t('quizDetail.toast.quizUpdated'));
			editQuizDialogOpen = false;
		} else {
			toast.error($t('quizDetail.toast.updateError'), { description: translateError(result.error) });
		}

		isUpdating = false;
	}

	// Edit Section
	function openEditSectionDialog(section: Section) {
		editSectionForm = {
			id: section.id,
			title: section.title,
			description: section.description
		};
		editSectionDialogOpen = true;
	}

	async function handleUpdateSection() {
		if (!quiz) return;
		isUpdating = true;

		const result = await updateSection(editSectionForm.id, {
			title: editSectionForm.title,
			description: editSectionForm.description
		});

		if (result.success) {
			// Update the section in the local state
			const sectionIndex = quiz.sections.findIndex(s => s.id === editSectionForm.id);
			if (sectionIndex !== -1) {
				quiz.sections[sectionIndex].title = result.data.title;
				quiz.sections[sectionIndex].description = result.data.description;
			}
			toast.success($t('quizDetail.toast.sectionUpdated'));
			editSectionDialogOpen = false;
		} else {
			toast.error($t('quizDetail.toast.updateError'), { description: translateError(result.error) });
		}

		isUpdating = false;
	}

	// Edit Question
	function openEditQuestionDialog(question: Question) {
		editQuestionForm = {
			id: question.id,
			question: question.question,
			answer: question.answer
		};
		editQuestionDialogOpen = true;
	}

	async function handleUpdateQuestion() {
		if (!quiz) return;
		isUpdating = true;

		const result = await updateQuestion(editQuestionForm.id, {
			question: editQuestionForm.question,
			answer: editQuestionForm.answer
		});

		if (result.success) {
			// Update the question in the local state
			for (const section of quiz.sections) {
				const questionIndex = section.questions.findIndex(q => q.id === editQuestionForm.id);
				if (questionIndex !== -1) {
					section.questions[questionIndex].question = result.data.question;
					section.questions[questionIndex].answer = result.data.answer;
					break;
				}
			}
			toast.success($t('quizDetail.toast.questionUpdated'));
			editQuestionDialogOpen = false;
		} else {
			toast.error($t('quizDetail.toast.updateError'), { description: translateError(result.error) });
		}

		isUpdating = false;
	}

	// === Editor: add section ===
	// Server controls the regen cap via the Quiz.RegenerationCap appsetting; fall back to 5
	// (the default) if an older API version omits the field.
	const REGEN_CAP = $derived(quiz?.regenerationCap ?? 5);
	const SPOTIFY_TRACK_PATTERN = /(?:https?:\/\/(?:open|play)\.spotify\.com\/(?:intl-[a-z]+\/)?track\/|spotify:track:)?([a-zA-Z0-9]{22})/i;

	let addSectionDialogOpen = $state(false);
	let addSectionForm = $state({ title: '', description: '' });
	let isAddingSection = $state(false);

	function openAddSectionDialog() {
		addSectionForm = { title: '', description: '' };
		addSectionDialogOpen = true;
	}

	async function handleAddSection() {
		if (!quiz || !addSectionForm.title.trim()) return;
		isAddingSection = true;
		const result = await addSectionToQuiz(quiz.id, {
			title: addSectionForm.title.trim(),
			description: addSectionForm.description.trim()
		});
		if (result.success) {
			quiz.sections = [...quiz.sections, { ...result.data, questions: [] }];
			toast.success($t('quizDetail.toast.sectionAdded'));
			addSectionDialogOpen = false;
		} else {
			toast.error($t('quizDetail.toast.addSectionError'), { description: translateError(result.error) });
		}
		isAddingSection = false;
	}

	// === Editor: delete section ===
	let deleteSectionDialogOpen = $state(false);
	let sectionToDelete = $state<Section | null>(null);
	let isDeletingSection = $state(false);

	function openDeleteSectionDialog(section: Section) {
		sectionToDelete = section;
		deleteSectionDialogOpen = true;
	}

	async function handleDeleteSection() {
		if (!quiz || !sectionToDelete) return;
		isDeletingSection = true;
		const result = await deleteSection(sectionToDelete.id);
		if (result.success) {
			quiz.sections = quiz.sections.filter((s) => s.id !== sectionToDelete!.id);
			toast.success($t('quizDetail.toast.sectionDeleted'));
			deleteSectionDialogOpen = false;
			sectionToDelete = null;
		} else {
			toast.error($t('quizDetail.toast.deleteSectionError'), { description: translateError(result.error) });
		}
		isDeletingSection = false;
	}

	// === Editor: add question via Spotify track URL ===
	let addQuestionDialogOpen = $state(false);
	let addQuestionForm = $state({ sectionId: '', spotifyTrackUrl: '' });
	let isAddingQuestion = $state(false);

	function openAddQuestionDialog(sectionId: string) {
		addQuestionForm = { sectionId, spotifyTrackUrl: '' };
		addQuestionDialogOpen = true;
	}

	async function handleAddQuestion() {
		if (!quiz || !addQuestionForm.sectionId) return;
		const match = SPOTIFY_TRACK_PATTERN.exec(addQuestionForm.spotifyTrackUrl.trim());
		if (!match) {
			toast.error($t('quizDetail.toast.invalidTrackUrl'));
			return;
		}
		const trackId = match[1];
		isAddingQuestion = true;
		const result = await addSpotifyTrackQuestion(addQuestionForm.sectionId, trackId);
		if (result.success) {
			const sectionIndex = quiz.sections.findIndex((s) => s.id === addQuestionForm.sectionId);
			if (sectionIndex !== -1) {
				quiz.sections[sectionIndex].questions = [
					...quiz.sections[sectionIndex].questions,
					result.data
				];
			}
			toast.success($t('quizDetail.toast.questionAdded'));
			addQuestionDialogOpen = false;
		} else {
			toast.error($t('quizDetail.toast.addQuestionError'), { description: translateError(result.error) });
		}
		isAddingQuestion = false;
	}

	// === Editor: delete question ===
	let deleteQuestionDialogOpen = $state(false);
	let questionToDelete = $state<{ sectionId: string; question: Question } | null>(null);
	let isDeletingQuestion = $state(false);

	function openDeleteQuestionDialog(sectionId: string, question: Question) {
		questionToDelete = { sectionId, question };
		deleteQuestionDialogOpen = true;
	}

	async function handleDeleteQuestion() {
		if (!quiz || !questionToDelete) return;
		isDeletingQuestion = true;
		const result = await deleteQuestion(questionToDelete.question.id);
		if (result.success) {
			const sectionIndex = quiz.sections.findIndex((s) => s.id === questionToDelete!.sectionId);
			if (sectionIndex !== -1) {
				quiz.sections[sectionIndex].questions = quiz.sections[sectionIndex].questions.filter(
					(q) => q.id !== questionToDelete!.question.id
				);
			}
			toast.success($t('quizDetail.toast.questionDeleted'));
			deleteQuestionDialogOpen = false;
			questionToDelete = null;
		} else {
			toast.error($t('quizDetail.toast.deleteQuestionError'), { description: translateError(result.error) });
		}
		isDeletingQuestion = false;
	}

	// === Editor: regenerate question ===
	const regenerationsUsed = $derived(quiz?.regenerationsUsed ?? 0);
	const regenerationsRemaining = $derived(Math.max(0, REGEN_CAP - regenerationsUsed));
	const canRegenerate = $derived(regenerationsRemaining > 0);

	let regeneratingQuestionId = $state<string | null>(null);

	async function handleRegenerateQuestion(question: Question) {
		if (!quiz || regeneratingQuestionId) return;
		regeneratingQuestionId = question.id;
		const result = await regenerateQuestion(question.id);
		if (result.success) {
			for (const section of quiz.sections) {
				const i = section.questions.findIndex((q) => q.id === question.id);
				if (i !== -1) {
					section.questions[i].question = result.data.question;
					section.questions[i].answer = result.data.answer;
					break;
				}
			}
			quiz.regenerationsUsed = (quiz.regenerationsUsed ?? 0) + 1;
			toast.success($t('quizDetail.toast.regenerated'));
		} else {
			toast.error($t('quizDetail.toast.regenerateError'), { description: translateError(result.error) });
		}
		regeneratingQuestionId = null;
	}

	// === Editor: drag-drop reorder (HTML5 native) ===
	let draggedSectionId = $state<string | null>(null);
	let draggedQuestion = $state<{ sectionId: string; questionId: string } | null>(null);

	function onSectionDragStart(sectionId: string) {
		draggedSectionId = sectionId;
	}

	async function onSectionDrop(targetSectionId: string) {
		if (!quiz || !draggedSectionId || draggedSectionId === targetSectionId) {
			draggedSectionId = null;
			return;
		}
		const ids = quiz.sections.map((s) => s.id);
		const fromIndex = ids.indexOf(draggedSectionId);
		const toIndex = ids.indexOf(targetSectionId);
		if (fromIndex === -1 || toIndex === -1) {
			draggedSectionId = null;
			return;
		}
		const reordered = [...ids];
		const [moved] = reordered.splice(fromIndex, 1);
		reordered.splice(toIndex, 0, moved);

		// Optimistic local update
		const previousOrder = quiz.sections;
		quiz.sections = reordered.map((id) => previousOrder.find((s) => s.id === id)!);
		draggedSectionId = null;

		const result = await reorderSections(quiz.id, reordered);
		if (!result.success) {
			toast.error($t('quizDetail.toast.reorderError'), { description: translateError(result.error) });
			quiz.sections = previousOrder;
		}
	}

	function onQuestionDragStart(sectionId: string, questionId: string) {
		draggedQuestion = { sectionId, questionId };
	}

	async function onQuestionDrop(sectionId: string, targetQuestionId: string) {
		if (!quiz || !draggedQuestion) return;
		// Only allow reordering within the same section.
		if (draggedQuestion.sectionId !== sectionId) {
			draggedQuestion = null;
			return;
		}
		if (draggedQuestion.questionId === targetQuestionId) {
			draggedQuestion = null;
			return;
		}
		const sectionIndex = quiz.sections.findIndex((s) => s.id === sectionId);
		if (sectionIndex === -1) {
			draggedQuestion = null;
			return;
		}
		const ids = quiz.sections[sectionIndex].questions.map((q) => q.id);
		const fromIndex = ids.indexOf(draggedQuestion.questionId);
		const toIndex = ids.indexOf(targetQuestionId);
		if (fromIndex === -1 || toIndex === -1) {
			draggedQuestion = null;
			return;
		}
		const reordered = [...ids];
		const [moved] = reordered.splice(fromIndex, 1);
		reordered.splice(toIndex, 0, moved);

		const previousQuestions = quiz.sections[sectionIndex].questions;
		quiz.sections[sectionIndex].questions = reordered.map(
			(id) => previousQuestions.find((q) => q.id === id)!
		);
		const movedSectionId = sectionId;
		draggedQuestion = null;

		const result = await reorderQuestions(movedSectionId, reordered);
		if (!result.success) {
			toast.error($t('quizDetail.toast.reorderError'), { description: translateError(result.error) });
			quiz.sections[sectionIndex].questions = previousQuestions;
		}
	}
</script>

<svelte:head>
	<title>{quiz?.title ? $t('quizDetail.pageTitle', { values: { title: quiz.title } }) : $t('quizDetail.pageTitleDefault')}</title>
</svelte:head>

<div class="container py-8">
	{#if isLoading}
		<div class="space-y-6">
			<div class="flex items-center gap-4">
				<Skeleton class="h-10 w-10" />
				<Skeleton class="h-8 w-64" />
			</div>
			<Skeleton class="h-24 w-full" />
			<Skeleton class="h-64 w-full" />
		</div>
	{:else if error}
		<Card.Root>
			<Card.Content class="flex flex-col items-center py-12">
				<AlertCircle class="h-12 w-12 text-destructive mb-4" />
				<h2 class="text-xl font-semibold mb-2">{$t('quizDetail.notFound')}</h2>
				<p class="text-muted-foreground text-center mb-4">{error}</p>
				<Button href="/quizzes">
					<ArrowLeft class="mr-2 h-4 w-4" />
					{$t('quizDetail.backButton')}
				</Button>
			</Card.Content>
		</Card.Root>
	{:else if quiz}
		<!-- Header -->
		<div class="mb-6">
			<Button variant="ghost" href="/quizzes" class="mb-4">
				<ArrowLeft class="mr-2 h-4 w-4" />
				{$t('quizDetail.backButton')}
			</Button>

			<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div>
					<div class="flex items-center gap-2">
						<h1 class="text-3xl font-bold tracking-tight">{quiz.title}</h1>
						{#if canEdit}
							<Button variant="ghost" size="icon" onclick={openEditQuizDialog} title={$t('quizDetail.edit.quiz.title')}>
								<Pencil class="h-4 w-4" />
							</Button>
						{/if}
					</div>
					<p class="text-muted-foreground mt-1">{quiz.description}</p>
					<div class="flex flex-wrap gap-2 mt-3">
						<Badge variant="secondary">
							{$t('quizzes.section', { values: { count: quiz.sections.length } })}
						</Badge>
						<Badge variant="outline">
							{$t('quizzes.question', { values: { count: totalQuestions } })}
						</Badge>
						<Badge variant={getStatusBadgeVariant(quiz.publicationStatus)}>
							{#if isDraft}
								<Lock class="mr-1 h-3 w-3" />
								{$t('quizDetail.publicationStatus.draft')}
							{:else if isPending}
								<Clock class="mr-1 h-3 w-3" />
								{$t('quizDetail.publicationStatus.pendingApproval')}
							{:else if isApproved}
								<Globe class="mr-1 h-3 w-3" />
								{$t('quizDetail.publicationStatus.approved')}
							{:else if isRejected}
								<Ban class="mr-1 h-3 w-3" />
								{$t('quizDetail.publicationStatus.rejected')}
							{/if}
						</Badge>
					</div>
				</div>
				<div class="flex flex-wrap gap-2">
					<!-- Submit/Withdraw actions based on status -->
					{#if isDraft}
						<Button
							variant="default"
							onclick={handleSubmitForApproval}
							disabled={isSubmitting}
						>
							{#if isSubmitting}
								<Loader2 class="mr-2 h-4 w-4 animate-spin" />
								{$t('quizDetail.actions.submitting')}
							{:else}
								<Send class="mr-2 h-4 w-4" />
								{$t('quizDetail.actions.submitForApproval')}
							{/if}
						</Button>
					{:else if isPending}
						<Button
							variant="outline"
							onclick={handleWithdrawSubmission}
							disabled={isWithdrawing}
						>
							{#if isWithdrawing}
								<Loader2 class="mr-2 h-4 w-4 animate-spin" />
								{$t('quizDetail.actions.withdrawing')}
							{:else}
								<Undo2 class="mr-2 h-4 w-4" />
								{$t('quizDetail.actions.withdrawSubmission')}
							{/if}
						</Button>
					{/if}
					<Button variant="outline" onclick={() => (shareDialogOpen = true)}>
						<Share2 class="mr-2 h-4 w-4" />
						{$t('common.share')}
					</Button>
					<Button href={`/quiz/${quiz.id}`} target="_blank">
						<Eye class="mr-2 h-4 w-4" />
						{$t('common.preview')}
					</Button>
					<Button variant="destructive" onclick={() => (deleteDialogOpen = true)}>
						<Trash2 class="mr-2 h-4 w-4" />
						{$t('common.delete')}
					</Button>
				</div>
			</div>
		</div>

		<!-- Rejection Reason (if rejected) -->
		{#if isRejected && quiz.rejectionReason}
			<Card.Root class="mb-6 border-destructive/50 bg-destructive/5">
				<Card.Header>
					<Card.Title class="text-lg flex items-center gap-2">
						<Ban class="h-5 w-5 text-destructive" />
						{$t('quizDetail.rejectionReason.title')}
					</Card.Title>
					<Card.Description>{$t('quizDetail.rejectionReason.description')}</Card.Description>
				</Card.Header>
				<Card.Content>
					<p class="text-destructive">{quiz.rejectionReason}</p>
				</Card.Content>
			</Card.Root>
		{/if}

		<!-- Decisive Question -->
		{#if quiz.decisiveQuestion}
			<Card.Root class="mb-6 border-primary/50 bg-primary/5">
				<Card.Header>
					<div class="flex items-start justify-between">
						<div>
							<Card.Title class="text-lg">{$t('quizDetail.decisiveQuestion.title')}</Card.Title>
							<Card.Description>{$t('quizDetail.decisiveQuestion.description')}</Card.Description>
						</div>
						{#if canEdit}
							<Button variant="ghost" size="icon" onclick={openEditQuizDialog} title={$t('quizDetail.edit.quiz.title')}>
								<Pencil class="h-4 w-4" />
							</Button>
						{/if}
					</div>
				</Card.Header>
				<Card.Content>
					<p class="font-medium">{quiz.decisiveQuestion}</p>
					<p class="text-sm text-muted-foreground mt-2">
						{$t('quizDetail.answer')} <span class="font-medium">{quiz.decisiveAnswer}</span>
					</p>
				</Card.Content>
			</Card.Root>
		{/if}

		<!-- Sections -->
		<div class="space-y-6">
			<div class="flex items-center justify-between flex-wrap gap-2">
				<h2 class="text-xl font-semibold">{$t('quizDetail.sections.title')}</h2>
				<div class="flex items-center gap-2">
					{#if canEdit}
						<Badge variant="outline" class="text-xs" title={$t('quizDetail.editor.regenTooltip', { values: { cap: REGEN_CAP } })}>
							{$t('quizDetail.editor.regenCounter', {
								values: { used: regenerationsUsed, cap: REGEN_CAP }
							})}
						</Badge>
						<Button variant="outline" size="sm" onclick={openAddSectionDialog}>
							<Plus class="mr-1 h-4 w-4" />
							{$t('quizDetail.editor.addSection')}
						</Button>
					{/if}
				</div>
			</div>

			{#if quiz.sections.length === 0}
				<Card.Root>
					<Card.Content class="flex flex-col items-center py-12">
						<Trophy class="h-12 w-12 text-muted-foreground mb-4" />
						<p class="text-muted-foreground">{$t('quizDetail.sections.empty')}</p>
					</Card.Content>
				</Card.Root>
			{:else}
				<Tabs.Root value={quiz.sections[0]?.id}>
					<Tabs.List class="w-full justify-start overflow-x-auto">
						{#each quiz.sections as section, index}
							<Tabs.Trigger
								value={section.id}
								draggable={canEdit}
								ondragstart={() => canEdit && onSectionDragStart(section.id)}
								ondragover={(e) => canEdit && e.preventDefault()}
								ondrop={(e) => {
									if (canEdit) {
										e.preventDefault();
										onSectionDrop(section.id);
									}
								}}
								class={canEdit ? 'cursor-grab' : ''}
							>
								{#if canEdit}
									<GripVertical class="mr-1 h-3 w-3 text-muted-foreground" />
								{/if}
								{$t('quizDetail.sections.tab', { values: { number: index + 1, title: section.title } })}
							</Tabs.Trigger>
						{/each}
					</Tabs.List>

					{#each quiz.sections as section}
						<Tabs.Content value={section.id} class="mt-4">
							<Card.Root>
								<Card.Header>
									<div class="flex items-start justify-between gap-2">
										<div class="min-w-0">
											<Card.Title>{section.title}</Card.Title>
											<Card.Description>{section.description}</Card.Description>
										</div>
										{#if canEdit}
											<div class="flex items-center gap-1 shrink-0">
												<Button variant="ghost" size="icon" onclick={() => openEditSectionDialog(section)} title={$t('quizDetail.edit.section.title')}>
													<Pencil class="h-4 w-4" />
												</Button>
												<Button
													variant="ghost"
													size="icon"
													onclick={() => openDeleteSectionDialog(section)}
													title={$t('quizDetail.editor.deleteSection')}
													class="text-destructive hover:text-destructive"
												>
													<Trash2 class="h-4 w-4" />
												</Button>
											</div>
										{/if}
									</div>
								</Card.Header>
								<Card.Content>
									{#if section.questions.length === 0}
										<p class="text-muted-foreground text-center py-8">
											{$t('quizDetail.sections.noQuestions')}
										</p>
									{:else}
										<div class="space-y-4">
											{#each section.questions as question, qIndex}
												<div
													class="p-4 rounded-lg border bg-muted/30 {canEdit ? 'cursor-grab' : ''}"
													role="listitem"
													draggable={canEdit}
													ondragstart={() => canEdit && onQuestionDragStart(section.id, question.id)}
													ondragover={(e) => canEdit && e.preventDefault()}
													ondrop={(e) => {
														if (canEdit) {
															e.preventDefault();
															onQuestionDrop(section.id, question.id);
														}
													}}
												>
													<div class="flex items-start gap-3">
														{#if canEdit}
															<GripVertical class="h-4 w-4 mt-1 shrink-0 text-muted-foreground" />
														{/if}
														<div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium">
															{qIndex + 1}
														</div>
														<div class="flex-1 min-w-0">
															<p class="font-medium">{question.question}</p>
															<p class="text-sm text-muted-foreground mt-1">
																{$t('quizDetail.answer')} <span class="font-medium">{question.answer}</span>
															</p>
															{#if question.song}
																<div class="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
																	<Music class="h-4 w-4 shrink-0" />
																	<span class="truncate">{question.song.title} • {question.song.artist}</span>
																	<a
																		href="https://open.spotify.com/track/{question.song.identifier}"
																		target="_blank"
																		rel="noopener noreferrer"
																		class="shrink-0 hover:text-primary"
																	>
																		<ExternalLink class="h-3 w-3" />
																	</a>
																</div>
															{/if}
														</div>
														{#if canEdit}
															<div class="flex items-center gap-1 shrink-0">
																<Button
																	variant="ghost"
																	size="icon"
																	onclick={() => handleRegenerateQuestion(question)}
																	disabled={!canRegenerate || regeneratingQuestionId === question.id}
																	title={canRegenerate
																		? $t('quizDetail.editor.regenerate', { values: { remaining: regenerationsRemaining } })
																		: $t('quizDetail.editor.regenLimitTooltip', { values: { cap: REGEN_CAP } })}
																>
																	{#if regeneratingQuestionId === question.id}
																		<Loader2 class="h-4 w-4 animate-spin" />
																	{:else}
																		<RotateCw class="h-4 w-4" />
																	{/if}
																</Button>
																<Button variant="ghost" size="icon" onclick={() => openEditQuestionDialog(question)} title={$t('quizDetail.edit.question.title')}>
																	<Pencil class="h-4 w-4" />
																</Button>
																<Button
																	variant="ghost"
																	size="icon"
																	onclick={() => openDeleteQuestionDialog(section.id, question)}
																	title={$t('quizDetail.editor.deleteQuestion')}
																	class="text-destructive hover:text-destructive"
																>
																	<Trash2 class="h-4 w-4" />
																</Button>
															</div>
														{/if}
													</div>
												</div>
											{/each}
										</div>
									{/if}
									{#if canEdit}
										<div class="mt-4 flex justify-center">
											<Button variant="outline" size="sm" onclick={() => openAddQuestionDialog(section.id)}>
												<Plus class="mr-1 h-4 w-4" />
												{$t('quizDetail.editor.addQuestion')}
											</Button>
										</div>
									{/if}
								</Card.Content>
							</Card.Root>
						</Tabs.Content>
					{/each}
				</Tabs.Root>
			{/if}
		</div>
	{/if}
</div>

<!-- Delete Confirmation Dialog -->
<Dialog.Root bind:open={deleteDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizzes.deleteDialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizzes.deleteDialog.description', { values: { title: quiz?.title } })}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteDialogOpen = false)} disabled={isDeleting}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDelete} disabled={isDeleting}>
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
			<Button variant="outline" onclick={() => (shareDialogOpen = false)}>{$t('common.close')}</Button>
			<Button href={`/quiz/${quiz?.id}`} target="_blank">
				<Eye class="mr-2 h-4 w-4" />
				{$t('common.preview')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Quiz Dialog -->
<Dialog.Root bind:open={editQuizDialogOpen}>
	<Dialog.Content class="sm:max-w-[500px]">
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.edit.quiz.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizDetail.edit.quiz.description')}
			</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			<div class="grid gap-2">
				<Label for="quiz-title">{$t('quizDetail.edit.form.title')}</Label>
				<Input
					id="quiz-title"
					bind:value={editQuizForm.title}
					placeholder={$t('quizDetail.edit.form.titlePlaceholder')}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="quiz-description">{$t('quizDetail.edit.form.description')}</Label>
				<Textarea
					id="quiz-description"
					bind:value={editQuizForm.description}
					placeholder={$t('quizDetail.edit.form.descriptionPlaceholder')}
					rows={3}
				/>
			</div>
			<Separator />
			<div class="grid gap-2">
				<Label for="quiz-decisive-question">{$t('quizDetail.edit.form.decisiveQuestion')}</Label>
				<Input
					id="quiz-decisive-question"
					bind:value={editQuizForm.decisiveQuestion}
					placeholder={$t('quizDetail.edit.form.decisiveQuestionPlaceholder')}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="quiz-decisive-answer">{$t('quizDetail.edit.form.decisiveAnswer')}</Label>
				<Input
					id="quiz-decisive-answer"
					bind:value={editQuizForm.decisiveAnswer}
					placeholder={$t('quizDetail.edit.form.decisiveAnswerPlaceholder')}
				/>
			</div>
			{#if availableTags.length > 0}
				<Separator />
				<div class="grid gap-2">
					<Label>{$t('quizDetail.edit.form.tagsLabel', { values: { selected: editQuizSelectedTagIds.size, max: MAX_TAGS } })}</Label>
					<div class="flex flex-wrap gap-2">
						{#each availableTags as tag (tag.id)}
							{@const selected = editQuizSelectedTagIds.has(tag.id)}
							<button
								type="button"
								onclick={() => toggleEditQuizTag(tag.id)}
								disabled={!selected && editQuizSelectedTagIds.size >= MAX_TAGS}
								class="rounded-full border px-3 py-1 text-xs transition-colors {selected
									? 'border-primary bg-primary text-primary-foreground'
									: 'border-input bg-card hover:bg-muted disabled:opacity-50'}"
							>
								{tag.name}
							</button>
						{/each}
					</div>
				</div>
			{/if}
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editQuizDialogOpen = false)} disabled={isUpdating}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleUpdateQuiz} disabled={isUpdating}>
				{#if isUpdating}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
					{$t('quizDetail.edit.saving')}
				{:else}
					{$t('quizDetail.edit.save')}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Section Dialog -->
<Dialog.Root bind:open={editSectionDialogOpen}>
	<Dialog.Content class="sm:max-w-[500px]">
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.edit.section.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizDetail.edit.section.description')}
			</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			<div class="grid gap-2">
				<Label for="section-title">{$t('quizDetail.edit.form.title')}</Label>
				<Input
					id="section-title"
					bind:value={editSectionForm.title}
					placeholder={$t('quizDetail.edit.form.titlePlaceholder')}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="section-description">{$t('quizDetail.edit.form.description')}</Label>
				<Textarea
					id="section-description"
					bind:value={editSectionForm.description}
					placeholder={$t('quizDetail.edit.form.descriptionPlaceholder')}
					rows={3}
				/>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editSectionDialogOpen = false)} disabled={isUpdating}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleUpdateSection} disabled={isUpdating}>
				{#if isUpdating}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
					{$t('quizDetail.edit.saving')}
				{:else}
					{$t('quizDetail.edit.save')}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Question Dialog -->
<Dialog.Root bind:open={editQuestionDialogOpen}>
	<Dialog.Content class="sm:max-w-[500px]">
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.edit.question.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizDetail.edit.question.description')}
			</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			<div class="grid gap-2">
				<Label for="question-text">{$t('quizDetail.edit.form.question')}</Label>
				<Textarea
					id="question-text"
					bind:value={editQuestionForm.question}
					placeholder={$t('quizDetail.edit.form.questionPlaceholder')}
					rows={2}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="question-answer">{$t('quizDetail.edit.form.answer')}</Label>
				<Input
					id="question-answer"
					bind:value={editQuestionForm.answer}
					placeholder={$t('quizDetail.edit.form.answerPlaceholder')}
				/>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editQuestionDialogOpen = false)} disabled={isUpdating}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleUpdateQuestion} disabled={isUpdating}>
				{#if isUpdating}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
					{$t('quizDetail.edit.saving')}
				{:else}
					{$t('quizDetail.edit.save')}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Add Section Dialog -->
<Dialog.Root bind:open={addSectionDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.editor.addSectionDialog.title')}</Dialog.Title>
			<Dialog.Description>{$t('quizDetail.editor.addSectionDialog.description')}</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			<div class="grid gap-2">
				<Label for="add-section-title">{$t('quizDetail.edit.form.sectionTitle')}</Label>
				<Input id="add-section-title" bind:value={addSectionForm.title} maxlength={200} />
			</div>
			<div class="grid gap-2">
				<Label for="add-section-description">{$t('quizDetail.edit.form.sectionDescription')}</Label>
				<Textarea
					id="add-section-description"
					bind:value={addSectionForm.description}
					rows={2}
					maxlength={400}
				/>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (addSectionDialogOpen = false)} disabled={isAddingSection}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleAddSection} disabled={isAddingSection || !addSectionForm.title.trim()}>
				{#if isAddingSection}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('quizDetail.editor.addSectionDialog.create')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Delete Section Dialog -->
<Dialog.Root bind:open={deleteSectionDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.editor.deleteSectionDialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizDetail.editor.deleteSectionDialog.description', {
					values: { title: sectionToDelete?.title ?? '' }
				})}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteSectionDialogOpen = false)} disabled={isDeletingSection}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDeleteSection} disabled={isDeletingSection}>
				{#if isDeletingSection}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.delete')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Add Question Dialog -->
<Dialog.Root bind:open={addQuestionDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.editor.addQuestionDialog.title')}</Dialog.Title>
			<Dialog.Description>{$t('quizDetail.editor.addQuestionDialog.description')}</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			<div class="grid gap-2">
				<Label for="add-question-url">{$t('quizDetail.editor.addQuestionDialog.urlLabel')}</Label>
				<Input
					id="add-question-url"
					type="url"
					bind:value={addQuestionForm.spotifyTrackUrl}
					placeholder="https://open.spotify.com/track/..."
				/>
				<p class="text-xs text-muted-foreground">{$t('quizDetail.editor.addQuestionDialog.hint')}</p>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (addQuestionDialogOpen = false)} disabled={isAddingQuestion}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleAddQuestion} disabled={isAddingQuestion || !addQuestionForm.spotifyTrackUrl.trim()}>
				{#if isAddingQuestion}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('quizDetail.editor.addQuestionDialog.create')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Delete Question Dialog -->
<Dialog.Root bind:open={deleteQuestionDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('quizDetail.editor.deleteQuestionDialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('quizDetail.editor.deleteQuestionDialog.description')}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteQuestionDialogOpen = false)} disabled={isDeletingQuestion}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDeleteQuestion} disabled={isDeletingQuestion}>
				{#if isDeletingQuestion}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.delete')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
