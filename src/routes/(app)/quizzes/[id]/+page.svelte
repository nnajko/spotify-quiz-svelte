<script lang="ts">
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import Tip from '$lib/components/app/Tip.svelte';
	import ShareLinkPanel from '$lib/components/app/ShareLinkPanel.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getQuiz, deleteQuiz, updateQuiz, submitQuizForApproval, withdrawQuizSubmission } from '$lib/api/quizzes';
	import {
		updateSection,
		deleteSection,
		reorderSections,
		reorderQuestions
	} from '$lib/api/sections';
	import { updateQuestion, deleteQuestion, regenerateQuestion, replaceQuestionSong } from '$lib/api/questions';
	import { getQuizReports, resolveQuizReports, type QuestionReportGroup, type QuizReportSummary } from '$lib/api/reports';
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
		GripVertical,
		BarChart3, ChevronUp, ChevronDown, Printer, Flag, CheckCheck, Shuffle, VolumeX } from '@lucide/svelte';

	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let error = $state<string | null>(null);

	// === Player reports (owner view) ===
	let reportSummary = $state<QuizReportSummary | null>(null);
	let resolvingReportKey = $state<string | null>(null);

	function reportGroupFor(questionId: string | null): QuestionReportGroup | undefined {
		return reportSummary?.groups.find((g) => g.questionId === questionId);
	}

	async function loadReports(quizId: string) {
		const result = await getQuizReports(quizId);
		reportSummary = result.success ? result.data : null;
	}

	async function handleResolveReports(questionId: string | null) {
		if (!quiz) return;
		resolvingReportKey = questionId ?? 'quiz';
		const result = await resolveQuizReports(quiz.id, questionId);
		resolvingReportKey = null;
		if (result.success) {
			toast.success($t('reports.editor.resolved'));
			await loadReports(quiz.id);
		} else {
			toast.error(translateError(result.error));
		}
	}

	function reasonSummary(group: QuestionReportGroup): string {
		return Object.entries(group.reasons)
			.map(([reason, count]) => `${$t(`reports.reasons.${reason}.label`)}${count && count > 1 ? ` (${count})` : ''}`)
			.join(', ');
	}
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
	
	// Owners can edit drafts, rejected and published quizzes (editing a published quiz sends it
	// back for review); a quiz waiting for review must be withdrawn first. Admins can edit anything.
	const canEdit = $derived(isDraft || isRejected || isApproved || auth.isAdmin);

	/**
	 * Content edits on a published quiz send it back for review on the server. Re-read the
	 * status afterwards so the badge and actions don't keep saying "Approved".
	 */
	async function refreshStatusAfterEdit() {
		if (!quiz || auth.isAdmin || quiz.publicationStatus !== 'Approved') return;
		const result = await getQuiz(quiz.id);
		if (result.success && quiz) {
			const wasApproved = quiz.publicationStatus === 'Approved';
			quiz.publicationStatus = result.data.publicationStatus;
			quiz.moderationFeedback = result.data.moderationFeedback;
			if (wasApproved && result.data.publicationStatus === 'PendingApproval') {
				toast.info($t('ux.editor.backToReview'));
			}
		}
	}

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
			void loadReports(id);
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
			void refreshStatusAfterEdit();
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
			void refreshStatusAfterEdit();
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
			void refreshStatusAfterEdit();
		} else {
			toast.error($t('quizDetail.toast.updateError'), { description: translateError(result.error) });
		}

		isUpdating = false;
	}

	// Server controls the regen cap via the Quiz.RegenerationCap appsetting; fall back to 5
	// (the default) if an older API version omits the field.
	const REGEN_CAP = $derived(quiz?.regenerationCap ?? 5);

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
			void refreshStatusAfterEdit();
			deleteSectionDialogOpen = false;
			sectionToDelete = null;
		} else {
			toast.error($t('quizDetail.toast.deleteSectionError'), { description: translateError(result.error) });
		}
		isDeletingSection = false;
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
			void refreshStatusAfterEdit();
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
		const previous = { question: question.question, answer: question.answer };
		const result = await regenerateQuestion(question.id);
		if (result.success) {
			setQuestionText(question.id, result.data.question, result.data.answer);
			quiz.regenerationsUsed = (quiz.regenerationsUsed ?? 0) + 1;
			// The regeneration slot is spent either way; undo just restores the old wording.
			toast.success($t('quizDetail.toast.regenerated'), {
				duration: 10000,
				action: {
					label: $t('ux.editor.undo'),
					onClick: () => void undoRegenerate(question.id, previous)
				}
			});
			void refreshStatusAfterEdit();
		} else {
			toast.error($t('quizDetail.toast.regenerateError'), { description: translateError(result.error) });
		}
		regeneratingQuestionId = null;
	}

	// === Editor: swap a question's song (e.g. one without a preview) ===
	const canReplaceSongs = $derived(quiz?.canReplaceSongs ?? false);
	const questionsWithoutPreview = $derived(
		quiz?.sections.flatMap((s) => s.questions).filter((q) => q.song && !q.song.previewUrl).length ?? 0
	);
	let replaceTarget = $state<Question | null>(null);
	let replacingQuestionId = $state<string | null>(null);

	async function confirmReplaceSong() {
		const question = replaceTarget;
		if (!quiz || !question || replacingQuestionId) return;
		replaceTarget = null;
		replacingQuestionId = question.id;
		const result = await replaceQuestionSong(quiz.id, question.id);
		if (result.success) {
			for (const section of quiz.sections) {
				const i = section.questions.findIndex((q) => q.id === question.id);
				if (i !== -1) section.questions[i] = { ...section.questions[i], ...result.data };
			}
			quiz.regenerationsUsed = (quiz.regenerationsUsed ?? 0) + 1;
			toast.success(
				result.data.song?.previewUrl ? $t('songSwap.toast.success') : $t('songSwap.toast.successNoPreview')
			);
			void refreshStatusAfterEdit();
		} else {
			toast.error($t('songSwap.toast.error'), { description: translateError(result.error) });
		}
		replacingQuestionId = null;
	}

	function setQuestionText(questionId: string, text: string, answer: string) {
		if (!quiz) return;
		for (const section of quiz.sections) {
			const i = section.questions.findIndex((q) => q.id === questionId);
			if (i !== -1) {
				section.questions[i].question = text;
				section.questions[i].answer = answer;
				return;
			}
		}
	}

	async function undoRegenerate(questionId: string, previous: { question: string; answer: string }) {
		const result = await updateQuestion(questionId, previous);
		if (result.success) {
			setQuestionText(questionId, result.data.question, result.data.answer);
			toast.success($t('ux.editor.undone'));
		} else {
			toast.error($t('quizDetail.toast.updateError'), { description: translateError(result.error) });
		}
	}

	// === Editor: move up/down (keyboard- and touch-friendly alternative to drag-drop) ===
	async function moveSection(sectionId: string, delta: -1 | 1) {
		if (!quiz) return;
		const ids = quiz.sections.map((s) => s.id);
		const from = ids.indexOf(sectionId);
		const to = from + delta;
		if (from === -1 || to < 0 || to >= ids.length) return;
		const target = ids[to];
		draggedSectionId = sectionId;
		await onSectionDrop(target);
		// Keep keyboard focus on the moved control
		queueMicrotask(() => document.getElementById(`move-section-${delta}-${sectionId}`)?.focus());
	}

	async function moveQuestion(sectionId: string, questionId: string, delta: -1 | 1) {
		if (!quiz) return;
		const section = quiz.sections.find((s) => s.id === sectionId);
		if (!section) return;
		const ids = section.questions.map((q) => q.id);
		const from = ids.indexOf(questionId);
		const to = from + delta;
		if (from === -1 || to < 0 || to >= ids.length) return;
		draggedQuestion = { sectionId, questionId };
		await onQuestionDrop(sectionId, ids[to]);
		queueMicrotask(() => document.getElementById(`move-question-${delta}-${questionId}`)?.focus());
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
		} else {
			void refreshStatusAfterEdit();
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
		} else {
			void refreshStatusAfterEdit();
		}
	}
</script>

{#snippet reportNotice(group: QuestionReportGroup, question: Question | null)}
	<div class="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm" role="status">
		<p class="flex flex-wrap items-center gap-2 font-medium">
			<Flag class="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
			{question
				? $t('reports.editor.questionReports', { values: { count: group.count } })
				: $t('reports.editor.quizReports', { values: { count: group.count } })}:
			<span class="font-normal">{reasonSummary(group)}</span>
		</p>
		{#if group.comments.length > 0}
			<ul class="mt-2 space-y-1 text-muted-foreground">
				{#each group.comments.slice(0, 5) as comment, i (i)}
					<li class="border-l-2 border-amber-500/40 pl-2">”{comment.comment}”</li>
				{/each}
			</ul>
		{/if}
		<div class="mt-3 flex flex-wrap gap-2">
			{#if question && canEdit}
				<Button
					size="sm"
					variant="outline"
					class="gap-1.5"
					disabled={!canRegenerate || regeneratingQuestionId === question.id}
					onclick={() => handleRegenerateQuestion(question)}
				>
					<RotateCw class="h-3.5 w-3.5" aria-hidden="true" />
					{$t('reports.editor.regenerate')}
				</Button>
			{/if}
			<Button
				size="sm"
				variant="outline"
				class="gap-1.5"
				disabled={resolvingReportKey === (question?.id ?? 'quiz')}
				onclick={() => handleResolveReports(question?.id ?? null)}
			>
				<CheckCheck class="h-3.5 w-3.5" aria-hidden="true" />
				{$t('reports.editor.markResolved')}
			</Button>
		</div>
		<p class="mt-2 text-xs text-muted-foreground">{$t('reports.editor.hint')}</p>
	</div>
{/snippet}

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
							<Tip content={$t('quizDetail.edit.quiz.title')}>
								<Button variant="ghost" size="icon" onclick={openEditQuizDialog} aria-label={$t('quizDetail.edit.quiz.title')}>
									<Pencil class="h-4 w-4" />
								</Button>
							</Tip>
						{/if}
					</div>
					<p class="text-muted-foreground mt-1">{quiz.description}</p>
					{#if quiz.originalQuizId && quiz.originalQuizTitle}
						<p class="text-sm text-muted-foreground mt-1">
							{$t('remix.remixOf')}
							<a href={`/quiz/${quiz.originalQuizId}`} class="font-medium text-primary hover:underline">
								{quiz.originalQuizTitle}
							</a>
						</p>
					{/if}
					<div class="flex flex-wrap gap-2 mt-3">
						<Badge variant="secondary">
							{$t('quizzes.section', { values: { count: quiz.sections.length } })}
						</Badge>
						<Badge variant="outline">
							{$t('quizzes.question', { values: { count: totalQuestions } })}
						</Badge>
						{#if quiz.style}
							<Badge variant="outline">{$t(`quizStyle.${quiz.style.toLowerCase()}.name`)}</Badge>
						{/if}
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
					{#if isApproved}
						<Button variant="outline" href="/quizzes/{quiz.id}/analytics">
							<BarChart3 class="mr-2 h-4 w-4" />
							{$t('quizDetail.actions.analytics')}
						</Button>
					{/if}
					<Button variant="outline" href="/quizzes/{quiz.id}/print">
						<Printer class="mr-2 h-4 w-4" />
						{$t('print.printAction')}
					</Button>
					<Button href={`/quiz/${quiz.id}?preview=1`} target="_blank">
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

		{#if isPending && !auth.isAdmin}
			<div role="status" class="mb-6 flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
				<div class="flex items-start gap-3">
					<Lock class="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
					<div>
						<p class="font-medium">{$t('ux.editor.lockedTitle')}</p>
						<p class="text-sm text-muted-foreground">{$t('ux.editor.lockedPending')}</p>
					</div>
				</div>
				<Button variant="outline" onclick={handleWithdrawSubmission} disabled={isWithdrawing} class="shrink-0">
					<Undo2 class="mr-2 h-4 w-4" aria-hidden="true" />
					{$t('ux.editor.withdrawToEdit')}
				</Button>
			</div>
		{:else if isApproved && !auth.isAdmin}
			<div role="note" class="mb-6 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
				<Globe class="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
				<p class="text-sm">{$t('ux.editor.approvedEditNotice')}</p>
			</div>
		{/if}

		<!-- Player reports about the whole quiz -->
		{#if reportGroupFor(null)}
			{@const quizGroup = reportGroupFor(null)!}
			<div class="mb-6">
				{@render reportNotice(quizGroup, null)}
			</div>
		{/if}

		<!-- Songs without a preview clip -->
		{#if canEdit && questionsWithoutPreview > 0}
			<div
				class="mb-6 flex items-start gap-3 rounded-lg border border-amber-500/50 bg-amber-500/5 p-4 text-sm"
				role="status"
			>
				<VolumeX class="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
				<p>
					{$t('songSwap.summary', { values: { count: questionsWithoutPreview } })}
					{canReplaceSongs ? $t('songSwap.summaryHintSwap') : $t('songSwap.summaryHintDelete')}
				</p>
			</div>
		{/if}

		<!-- Automated moderation feedback (sent back to draft) -->
		{#if isDraft && quiz.moderationFeedback}
			<Card.Root class="mb-6 border-amber-500/50 bg-amber-500/5" role="status">
				<Card.Header>
					<Card.Title class="text-lg flex items-center gap-2">
						<Ban class="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
						{$t('quizDetail.moderationFeedback.title')}
					</Card.Title>
					<Card.Description>{$t('quizDetail.moderationFeedback.description')}</Card.Description>
				</Card.Header>
				<Card.Content>
					<p class="whitespace-pre-line">{quiz.moderationFeedback}</p>
				</Card.Content>
			</Card.Root>
		{/if}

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
							<Tip content={$t('quizDetail.edit.quiz.title')}>
								<Button variant="ghost" size="icon" onclick={openEditQuizDialog} aria-label={$t('quizDetail.edit.quiz.title')}>
									<Pencil class="h-4 w-4" />
								</Button>
							</Tip>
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
						<Tip content={$t('quizDetail.editor.regenTooltip', { values: { cap: REGEN_CAP } })}>
							<Badge variant="outline" class="text-xs">
								{$t('ux.editor.regenRemaining', { values: { count: regenerationsRemaining } })}
							</Badge>
						</Tip>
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
											{@const sIndex = quiz.sections.indexOf(section)}
											<div class="flex items-center gap-1 shrink-0">
												{#if quiz.sections.length > 1}
													<Tip content={$t('ux.editor.moveSectionUp')}>
														<Button
															id={`move-section--1-${section.id}`}
															variant="ghost"
															size="icon"
															disabled={sIndex === 0}
															onclick={() => moveSection(section.id, -1)}
															aria-label={$t('ux.editor.moveSectionUp')}
														>
															<ChevronUp class="h-4 w-4" />
														</Button>
													</Tip>
													<Tip content={$t('ux.editor.moveSectionDown')}>
														<Button
															id={`move-section-1-${section.id}`}
															variant="ghost"
															size="icon"
															disabled={sIndex === quiz.sections.length - 1}
															onclick={() => moveSection(section.id, 1)}
															aria-label={$t('ux.editor.moveSectionDown')}
														>
															<ChevronDown class="h-4 w-4" />
														</Button>
													</Tip>
												{/if}
												<Tip content={$t('quizDetail.edit.section.title')}>
													<Button variant="ghost" size="icon" onclick={() => openEditSectionDialog(section)} aria-label={$t('quizDetail.edit.section.title')}>
														<Pencil class="h-4 w-4" />
													</Button>
												</Tip>
												<Tip content={$t('quizDetail.editor.deleteSection')}>
													<Button
														variant="ghost"
														size="icon"
														onclick={() => openDeleteSectionDialog(section)}
														aria-label={$t('quizDetail.editor.deleteSection')}
														class="text-destructive hover:text-destructive"
													>
														<Trash2 class="h-4 w-4" />
													</Button>
												</Tip>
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
																	{#if !question.song.previewUrl}
																		<Tip content={$t('songSwap.noPreviewTooltip')}>
																			<Badge
																				variant="outline"
																				class="shrink-0 gap-1 border-amber-500/50 text-amber-700 dark:text-amber-400"
																			>
																				<VolumeX class="h-3 w-3" aria-hidden="true" />
																				{$t('songSwap.noPreview')}
																			</Badge>
																		</Tip>
																	{/if}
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
															{#if reportGroupFor(question.id)}
																<div class="mt-3">
																	{@render reportNotice(reportGroupFor(question.id)!, question)}
																</div>
															{/if}
														</div>
														{#if canEdit}
															<div class="flex flex-wrap items-center justify-end gap-1 shrink-0">
																{#if section.questions.length > 1}
																	<Tip content={$t('ux.editor.moveQuestionUp')}>
																		<Button
																			id={`move-question--1-${question.id}`}
																			variant="ghost"
																			size="icon"
																			disabled={qIndex === 0}
																			onclick={() => moveQuestion(section.id, question.id, -1)}
																			aria-label={$t('ux.editor.moveQuestionUp')}
																		>
																			<ChevronUp class="h-4 w-4" />
																		</Button>
																	</Tip>
																	<Tip content={$t('ux.editor.moveQuestionDown')}>
																		<Button
																			id={`move-question-1-${question.id}`}
																			variant="ghost"
																			size="icon"
																			disabled={qIndex === section.questions.length - 1}
																			onclick={() => moveQuestion(section.id, question.id, 1)}
																			aria-label={$t('ux.editor.moveQuestionDown')}
																		>
																			<ChevronDown class="h-4 w-4" />
																		</Button>
																	</Tip>
																{/if}
																<Tip content={!canReplaceSongs
																		? $t('songSwap.unavailable')
																		: canRegenerate
																			? $t('songSwap.action', { values: { remaining: regenerationsRemaining } })
																			: $t('quizDetail.editor.regenLimitTooltip', { values: { cap: REGEN_CAP } })}>
																	<Button
																		variant="ghost"
																		size="icon"
																		onclick={() => (replaceTarget = question)}
																		disabled={!canReplaceSongs || !canRegenerate || replacingQuestionId === question.id}
																		aria-label={!canReplaceSongs
																			? $t('songSwap.unavailable')
																			: $t('songSwap.action', { values: { remaining: regenerationsRemaining } })}
																	>
																		{#if replacingQuestionId === question.id}
																			<Loader2 class="h-4 w-4 animate-spin" />
																		{:else}
																			<Shuffle class="h-4 w-4" />
																		{/if}
																	</Button>
																</Tip>
																<Tip content={canRegenerate
																		? $t('quizDetail.editor.regenerate', { values: { remaining: regenerationsRemaining } })
																		: $t('quizDetail.editor.regenLimitTooltip', { values: { cap: REGEN_CAP } })}>
																	<Button
																		variant="ghost"
																		size="icon"
																		onclick={() => handleRegenerateQuestion(question)}
																		disabled={!canRegenerate || regeneratingQuestionId === question.id}
																		aria-label={canRegenerate
																			? $t('quizDetail.editor.regenerate', { values: { remaining: regenerationsRemaining } })
																			: $t('quizDetail.editor.regenLimitTooltip', { values: { cap: REGEN_CAP } })}
																	>
																		{#if regeneratingQuestionId === question.id}
																			<Loader2 class="h-4 w-4 animate-spin" />
																		{:else}
																			<RotateCw class="h-4 w-4" />
																		{/if}
																	</Button>
																</Tip>
																<Tip content={$t('quizDetail.edit.question.title')}>
																	<Button variant="ghost" size="icon" onclick={() => openEditQuestionDialog(question)} aria-label={$t('quizDetail.edit.question.title')}>
																		<Pencil class="h-4 w-4" />
																	</Button>
																</Tip>
																<Tip content={$t('quizDetail.editor.deleteQuestion')}>
																	<Button
																		variant="ghost"
																		size="icon"
																		onclick={() => openDeleteQuestionDialog(section.id, question)}
																		aria-label={$t('quizDetail.editor.deleteQuestion')}
																		class="text-destructive hover:text-destructive"
																	>
																		<Trash2 class="h-4 w-4" />
																	</Button>
																</Tip>
															</div>
														{/if}
													</div>
												</div>
											{/each}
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

<!-- Swap song confirmation -->
<Dialog.Root open={replaceTarget !== null} onOpenChange={(open) => { if (!open) replaceTarget = null; }}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('songSwap.dialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('songSwap.dialog.description', {
					values: { song: replaceTarget?.song?.title ?? '', remaining: regenerationsRemaining }
				})}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (replaceTarget = null)}>{$t('common.cancel')}</Button>
			<Button onclick={confirmReplaceSong}>
				<Shuffle class="mr-2 h-4 w-4" />
				{$t('songSwap.dialog.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Share Dialog -->
<ResponsiveDialog
	bind:open={shareDialogOpen}
	title={$t('quizzes.shareDialog.title')}
	description={$t('quizzes.shareDialog.description')}
>
	<ShareLinkPanel url={shareUrl} title={quiz?.title} />
	{#snippet footer()}
			<Button variant="outline" onclick={() => (shareDialogOpen = false)}>{$t('common.close')}</Button>
			<Button href={`/quiz/${quiz?.id}?preview=1`} target="_blank">
				<Eye class="mr-2 h-4 w-4" />
				{$t('common.preview')}
			</Button>
	{/snippet}
</ResponsiveDialog>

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
