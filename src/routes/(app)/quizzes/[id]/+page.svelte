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
	import { updateTriviaQuestion, regenerateTriviaQuestion, deleteTriviaQuestion, reorderTriviaQuestions } from '$lib/api/trivia';
	import { getQuizReports, resolveQuizReports, type QuestionReportGroup, type QuizReportSummary } from '$lib/api/reports';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import type { Quiz, PublicationStatus, Section, Question } from '$lib/types/api';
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
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import QuizStatusBadge from '$lib/components/app/QuizStatusBadge.svelte';
	import { estimateSoloMinutes } from '$lib/utils/quiz-duration';

	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import {
		ArrowLeft,
		Share2,
		Trash2,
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
		Undo2,
		Pencil,
		RotateCw,
		GripVertical,
		BarChart3, ChevronUp, ChevronDown, Printer, Flag, CheckCheck, Shuffle, VolumeX, Play, Tv, Ellipsis, RefreshCw } from '@lucide/svelte';
	import { Progress } from '$lib/components/ui/progress';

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
	let editQuestionForm = $state({ id: '', question: '', answer: '', wrong: ['', '', ''] });
	// Trivia quizzes: multiple-choice questions with three wrong answers and no song.
	const isTrivia = $derived(quiz?.kind === 'Trivia');

	/** Writes a trivia question returned by the API back into the local quiz. */
	function applyTriviaQuestion(updated: Question) {
		if (!quiz) return;
		for (const section of quiz.sections) {
			const target = section.questions.find((q) => q.id === updated.id);
			if (target) {
				target.question = updated.question;
				target.answer = updated.answer;
				target.wrongAnswers = updated.wrongAnswers;
				target.options = updated.options;
				return;
			}
		}
	}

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

	// Edit Quiz
	function openEditQuizDialog() {
		if (!quiz) return;
		editQuizForm = {
			title: quiz.title,
			description: quiz.description,
			decisiveQuestion: quiz.decisiveQuestion || '',
			decisiveAnswer: quiz.decisiveAnswer || ''
		};
		editQuizDialogOpen = true;
	}

	async function handleUpdateQuiz() {
		if (!quiz) return;
		isUpdating = true;

		const result = await updateQuiz(quiz.id, {
			title: editQuizForm.title,
			description: editQuizForm.description,
			decisiveQuestion: editQuizForm.decisiveQuestion,
			decisiveAnswer: editQuizForm.decisiveAnswer
		});

		if (result.success) {
			quiz.title = result.data.title;
			quiz.description = result.data.description;
			quiz.decisiveQuestion = result.data.decisiveQuestion;
			quiz.decisiveAnswer = result.data.decisiveAnswer;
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
			answer: question.answer,
			wrong: [...(question.wrongAnswers ?? ['', '', ''])]
		};
		editQuestionDialogOpen = true;
	}

	async function handleUpdateQuestion() {
		if (!quiz) return;
		isUpdating = true;

		if (isTrivia) {
			const trivia = await updateTriviaQuestion(editQuestionForm.id, {
				text: editQuestionForm.question,
				correctAnswer: editQuestionForm.answer,
				wrongAnswers: editQuestionForm.wrong
			});
			if (trivia.success) {
				applyTriviaQuestion(trivia.data);
				toast.success($t('quizDetail.toast.questionUpdated'));
				editQuestionDialogOpen = false;
				void refreshStatusAfterEdit();
			} else {
				toast.error($t('quizDetail.toast.updateError'), { description: translateError(trivia.error) });
			}
			isUpdating = false;
			return;
		}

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
		const result = isTrivia
			? await deleteTriviaQuestion(questionToDelete.question.id)
			: await deleteQuestion(questionToDelete.question.id);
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
		if (isTrivia) {
			const previousTrivia = { text: question.question, correctAnswer: question.answer, wrongAnswers: [...(question.wrongAnswers ?? [])] };
			const trivia = await regenerateTriviaQuestion(question.id);
			if (trivia.success) {
				applyTriviaQuestion(trivia.data);
				quiz.regenerationsUsed = (quiz.regenerationsUsed ?? 0) + 1;
				toast.success($t('quizDetail.toast.regenerated'), {
					duration: 10000,
					action: {
						label: $t('ux.editor.undo'),
						onClick: () => {
							void updateTriviaQuestion(question.id, previousTrivia).then((r) => {
								if (r.success) applyTriviaQuestion(r.data);
							});
						}
					}
				});
				void refreshStatusAfterEdit();
			} else {
				toast.error($t('quizDetail.toast.regenerateError'), { description: translateError(trivia.error) });
			}
			regeneratingQuestionId = null;
			return;
		}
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

	// "Byt alla låtar utan smakprov": the same swap, one song at a time. Each swap uses one of the
	// quiz's regenerations, so it stops when they run out.
	let bulkReplace = $state<{ done: number; total: number } | null>(null);
	const bulkReplaceCount = $derived(Math.min(questionsWithoutPreview, regenerationsRemaining));

	async function replaceAllWithoutPreview() {
		if (!quiz || bulkReplace || replacingQuestionId) return;
		const targets = quiz.sections
			.flatMap((section) => section.questions)
			.filter((q) => q.song && !q.song.previewUrl)
			.slice(0, bulkReplaceCount);
		if (targets.length === 0) return;

		let swapped = 0;
		let stillMissing = 0;
		let failed = 0;
		bulkReplace = { done: 0, total: targets.length };
		for (const question of targets) {
			replacingQuestionId = question.id;
			const result = await replaceQuestionSong(quiz.id, question.id);
			if (result.success) {
				for (const section of quiz.sections) {
					const i = section.questions.findIndex((q) => q.id === question.id);
					if (i !== -1) section.questions[i] = { ...section.questions[i], ...result.data };
				}
				quiz.regenerationsUsed = (quiz.regenerationsUsed ?? 0) + 1;
				if (result.data.song?.previewUrl) swapped++;
				else stillMissing++;
			} else {
				failed++;
				// Out of regenerations (or rate limited): the rest would fail the same way
				if (result.error.code === 'Quiz.RegenerationLimitReached' || result.error.code.endsWith('RateLimited')) break;
			}
			bulkReplace = { done: bulkReplace.done + 1, total: targets.length };
		}
		replacingQuestionId = null;
		bulkReplace = null;

		const summary = $t('songSwap.bulk.summary', { values: { swapped, stillMissing, failed } });
		if (failed > 0) toast.error(summary);
		else toast.success(summary);
		void refreshStatusAfterEdit();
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

		const result = isTrivia
			? await reorderTriviaQuestions(movedSectionId, reordered)
			: await reorderQuestions(movedSectionId, reordered);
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
				<div class="flex flex-wrap items-center gap-2 mt-3">
					<QuizStatusBadge status={quiz.publicationStatus} />
					<Badge variant="outline">
						{$t(quiz?.kind === 'Trivia' ? 'mc.questionCount' : 'ux.quizPage.songs', { values: { count: totalQuestions } })}
					</Badge>
					{#if totalQuestions > 0}
						<Badge variant="outline">
							{$t('quizLength.soloShort', { values: { solo: estimateSoloMinutes(totalQuestions) } })}
						</Badge>
					{/if}
					{#if quiz.kind === 'Trivia'}
						<Badge variant="outline">{$t('trivia.badge')}</Badge>
					{:else if quiz.style}
						<Badge variant="outline">{$t(`quizStyle.${quiz.style.toLowerCase()}.name`)}</Badge>
					{/if}
				</div>
			</div>

			<!-- The two ways to play lead; everything else lives in one menu -->
			<div class="mt-5 flex gap-2">
				<Button class="flex-1 gap-1.5 sm:flex-none" href={`/play/${quiz.id}?start=1`}>
					<Play class="h-4 w-4" aria-hidden="true" />
					{$t('ux.quizPage.playSolo')}
				</Button>
				<Button variant="outline" class="flex-1 gap-1.5 sm:flex-none" href={`/host/${quiz.id}`}>
					<Tv class="h-4 w-4" aria-hidden="true" />
					{$t('ux.quizPage.host')}
				</Button>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="outline" size="icon" class="shrink-0" aria-label={$t('quizzes.card.more')}>
								<Ellipsis class="h-4 w-4" />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="w-52">
						<DropdownMenu.Item onclick={() => (shareDialogOpen = true)}>
							<Share2 aria-hidden="true" />{$t('common.share')}
						</DropdownMenu.Item>
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a href={`/quiz/${quiz?.id}?preview=1`} target="_blank" {...props}><Eye aria-hidden="true" />{$t('quizzes.card.publicPage')}</a>
							{/snippet}
						</DropdownMenu.Item>
						{#if isApproved}
							<DropdownMenu.Item>
								{#snippet child({ props })}
									<a href={`/quizzes/${quiz?.id}/analytics`} {...props}><BarChart3 aria-hidden="true" />{$t('quizDetail.actions.analytics')}</a>
								{/snippet}
							</DropdownMenu.Item>
						{/if}
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a href={`/quizzes/${quiz?.id}/print`} {...props}><Printer aria-hidden="true" />{$t('print.printAction')}</a>
							{/snippet}
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Item variant="destructive" onclick={() => (deleteDialogOpen = true)}>
							<Trash2 aria-hidden="true" />{$t('common.delete')}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		</div>

		<!-- Who can see the quiz, in one line, with the one action that changes it -->
		{#if !auth.isAdmin || isDraft || isPending}
			<div
				role="status"
				class="mb-6 flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between {isApproved
					? 'border-primary/30 bg-primary/5'
					: 'bg-muted/40'}"
			>
				<div class="flex items-start gap-3">
					{#if isApproved}
						<Globe class="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
					{:else if isPending}
						<Clock class="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
					{:else if isRejected}
						<Ban class="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
					{:else}
						<Lock class="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
					{/if}
					<div class="text-sm">
						{#if isDraft}
							<p class="font-medium">{$t('quizDetail.publicationStatus.draftDescription')}</p>
							<p class="text-muted-foreground">{$t('quizDetail.publish.draftHint')}</p>
						{:else if isPending}
							<p class="font-medium">{$t('ux.editor.lockedTitle')}</p>
							<p class="text-muted-foreground">{$t('ux.editor.lockedPending')}</p>
						{:else if isApproved}
							<p class="font-medium">{$t('quizDetail.publicationStatus.approvedDescription')}</p>
							<p class="text-muted-foreground">{$t('ux.editor.approvedEditNotice')}</p>
						{:else}
							<p class="font-medium">{$t('quizDetail.publicationStatus.rejectedDescription')}</p>
						{/if}
					</div>
				</div>
				{#if isDraft}
					<Button onclick={handleSubmitForApproval} disabled={isSubmitting} class="shrink-0">
						{#if isSubmitting}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" />
							{$t('quizDetail.actions.submitting')}
						{:else}
							<Globe class="mr-2 h-4 w-4" aria-hidden="true" />
							{$t('quizDetail.actions.submitForApproval')}
						{/if}
					</Button>
				{:else if isPending}
					<Button variant="outline" onclick={handleWithdrawSubmission} disabled={isWithdrawing} class="shrink-0">
						{#if isWithdrawing}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" />
							{$t('quizDetail.actions.withdrawing')}
						{:else}
							<Undo2 class="mr-2 h-4 w-4" aria-hidden="true" />
							{$t('quizDetail.actions.withdrawSubmission')}
						{/if}
					</Button>
				{/if}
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
				<div class="min-w-0 flex-1 space-y-3">
					<p>
						{$t('songSwap.summary', { values: { count: questionsWithoutPreview } })}
						{canReplaceSongs ? $t('songSwap.summaryHintSwap') : $t('songSwap.summaryHintDelete')}
					</p>
					{#if canReplaceSongs}
						{#if bulkReplace}
							<div class="space-y-1.5" role="status" aria-live="polite">
								<p class="font-medium">
									{$t('songSwap.bulk.progress', { values: { done: bulkReplace.done, total: bulkReplace.total } })}
								</p>
								<Progress value={Math.round((bulkReplace.done / bulkReplace.total) * 100)} class="h-2" />
							</div>
						{:else if bulkReplaceCount > 0}
							<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
								<Button size="sm" variant="outline" disabled={replacingQuestionId !== null} onclick={replaceAllWithoutPreview}>
									<RefreshCw class="mr-2 h-4 w-4" aria-hidden="true" />
									{$t('songSwap.bulk.button', { values: { count: bulkReplaceCount } })}
								</Button>
								{#if bulkReplaceCount < questionsWithoutPreview}
									<span class="text-xs text-muted-foreground">
										{$t('songSwap.bulk.limited', { values: { count: bulkReplaceCount } })}
									</span>
								{/if}
							</div>
						{:else}
							<p class="text-xs text-muted-foreground">{$t('songSwap.bulk.noneLeft')}</p>
						{/if}
					{/if}
				</div>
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
															{#if !quiz.isPartyOnly}
																<p class="font-medium">{question.question}</p>
																<p class="text-sm text-muted-foreground mt-1">
																	{$t('quizDetail.answer')} <span class="font-medium">{question.answer}</span>
																</p>
															{/if}
															{#if question.wrongAnswers?.length}
																<p class="mt-1 text-sm text-muted-foreground">
																	{$t('trivia.editor.wrong')} <span>{question.wrongAnswers.join(' · ')}</span>
																</p>
															{/if}
															{#if question.song}
																<div class="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
																	<Music class="h-4 w-4 shrink-0" />
																	<span class="truncate">{question.song.title} • {question.song.artist}</span>
																	{#if question.song.year > 0}
																		<Tip content={question.song.yearVerified ? $t('extras.editor.verified') : $t('extras.editor.unverifiedHint')}>
																			<Badge
																				variant="outline"
																				class="shrink-0 tabular-nums {question.song.yearVerified ? '' : 'border-dashed text-muted-foreground'}"
																			>
																				{question.song.year}
																				<span class="sr-only">– {question.song.yearVerified ? $t('extras.editor.verified') : $t('extras.editor.unverified')}</span>
																			</Badge>
																		</Tip>
																	{/if}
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
																		class="-m-2 shrink-0 rounded p-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
																		aria-label="{$t('quickPlay.openInSpotify')}: {question.song.title}"
																	>
																		<ExternalLink class="h-3.5 w-3.5" aria-hidden="true" />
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
																{#if !isTrivia}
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
																{/if}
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
			{#if isTrivia}
				<fieldset class="grid gap-2">
					<legend class="mb-1 text-sm font-medium">{$t('trivia.editor.wrongLegend')}</legend>
					{#each editQuestionForm.wrong as _, i (i)}
						<Label for="question-wrong-{i}" class="sr-only">{$t('trivia.editor.wrongLabel', { values: { number: i + 1 } })}</Label>
						<Input id="question-wrong-{i}" bind:value={editQuestionForm.wrong[i]} placeholder={$t('trivia.editor.wrongLabel', { values: { number: i + 1 } })} />
					{/each}
					<p class="text-xs text-muted-foreground">{$t('trivia.editor.wrongHint')}</p>
				</fieldset>
			{/if}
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
