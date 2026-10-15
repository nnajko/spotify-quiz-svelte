<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import { approveQuiz, rejectQuiz, unpublishQuiz, regenerateCoverImage } from '$lib/api/admin';
	import { getQuiz, updateQuiz, deleteQuiz } from '$lib/api/quizzes';
	import { getLatestModerationReviews } from '$lib/api/moderation';
	import type { AdminQuizSummary, Quiz } from '$lib/types/api';
	import type { QuizModerationReview } from '$lib/types/moderation';
	import { translateError } from '$lib/utils/translate-error';
	import { formatDateTime } from '$lib/utils/date-format';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Tabs from '$lib/components/ui/tabs';
	import * as Accordion from '$lib/components/ui/accordion';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import QuizStatusBadge from './QuizStatusBadge.svelte';
	import ModerationReviewSummary from './ModerationReviewSummary.svelte';
	import { toast } from 'svelte-sonner';
	import {
		Check,
		ExternalLink,
		EyeOff,
		ImageOff,
		Loader2,
		Music,
		Pencil,
		RefreshCw,
		Star,
		Trash2,
		VolumeX,
		X
	} from '@lucide/svelte';

	interface Props {
		quizId: string | null;
		/** The row from the list, if loaded, for stats the quiz endpoint doesn't return */
		summary?: AdminQuizSummary | null;
		onClose: () => void;
		onChanged: () => void;
	}

	let { quizId, summary = null, onClose, onChanged }: Props = $props();

	let quiz = $state<Quiz | null>(null);
	let review = $state<QuizModerationReview | undefined>(undefined);
	let failed = $state(false);
	let busy = $state<string | null>(null);
	let tab = $state('content');

	let rejecting = $state(false);
	let rejectReason = $state('');

	let edit = $state({ title: '', description: '', decisiveQuestion: '', decisiveAnswer: '' });

	const lang = $derived($locale ?? 'sv');
	const songCount = $derived(quiz ? quiz.sections.reduce((sum, s) => sum + s.questions.length, 0) : 0);
	const missingPreviews = $derived(
		quiz ? quiz.sections.flatMap((s) => s.questions).filter((q) => q.song && !q.song.previewUrl).length : 0
	);

	async function load(id: string) {
		failed = false;
		const result = await getQuiz(id);
		if (id !== quizId) return;
		if (!result.success) {
			failed = true;
			return;
		}
		quiz = result.data;
		edit = {
			title: result.data.title,
			description: result.data.description,
			decisiveQuestion: result.data.decisiveQuestion ?? '',
			decisiveAnswer: result.data.decisiveAnswer ?? ''
		};
		if (result.data.publicationStatus === 'PendingApproval') {
			const reviews = await getLatestModerationReviews([id]);
			if (id === quizId && reviews.success) review = reviews.data[0];
		}
	}

	$effect(() => {
		if (quizId) {
			quiz = null;
			review = undefined;
			rejecting = false;
			rejectReason = '';
			tab = 'content';
			void load(quizId);
		}
	});

	async function afterChange(message: string) {
		toast.success(message);
		onChanged();
		void adminBadges.refresh();
		if (quizId) await load(quizId);
	}

	async function approve() {
		if (!quiz) return;
		busy = 'approve';
		const result = await approveQuiz(quiz.id);
		busy = null;
		if (result.success) await afterChange($t('admin.quizzes.toast.approved', { values: { title: quiz.title } }));
		else toast.error($t('admin.quizzes.toast.approveError'), { description: translateError(result.error) });
	}

	async function reject() {
		if (!quiz || !rejectReason.trim()) return;
		busy = 'reject';
		const result = await rejectQuiz(quiz.id, rejectReason.trim());
		busy = null;
		if (result.success) {
			rejecting = false;
			rejectReason = '';
			await afterChange($t('admin.quizzes.toast.rejected', { values: { title: quiz.title } }));
		} else {
			toast.error($t('admin.quizzes.toast.rejectError'), { description: translateError(result.error) });
		}
	}

	async function unpublish() {
		if (!quiz) return;
		const ok = await askConfirm({
			title: $t('admin.quizzes.unpublishConfirm.title', { values: { title: quiz.title } }),
			description: $t('admin.quizzes.unpublishConfirm.description'),
			confirmLabel: $t('admin.quizzes.actions.unpublish')
		});
		if (!ok) return;
		busy = 'unpublish';
		const result = await unpublishQuiz(quiz.id);
		busy = null;
		if (result.success) await afterChange($t('admin.quizzes.toast.unpublished', { values: { title: quiz.title } }));
		else toast.error($t('admin.quizzes.toast.unpublishError'), { description: translateError(result.error) });
	}

	async function regenerateCover() {
		if (!quiz) return;
		busy = 'cover';
		const result = await regenerateCoverImage(quiz.id);
		busy = null;
		if (result.success) await afterChange($t('admin.quizzes.toast.coverImageRegenerated'));
		else toast.error($t('admin.quizzes.toast.coverImageRegenerateError'), { description: translateError(result.error) });
	}

	async function saveDetails(event: SubmitEvent) {
		event.preventDefault();
		if (!quiz || !edit.title.trim()) return;
		busy = 'save';
		const result = await updateQuiz(quiz.id, {
			title: edit.title.trim(),
			description: edit.description.trim(),
			decisiveQuestion: edit.decisiveQuestion.trim(),
			decisiveAnswer: edit.decisiveAnswer.trim()
		});
		busy = null;
		if (result.success) await afterChange($t('admin.quizzes.toast.updated', { values: { title: edit.title } }));
		else toast.error($t('admin.quizzes.toast.updateError'), { description: translateError(result.error) });
	}

	async function remove() {
		if (!quiz) return;
		const ok = await askConfirm({
			title: $t('admin.quizzes.deleteModal.title'),
			description: `${$t('admin.quizzes.deleteModal.description', { values: { title: quiz.title } })} ${$t('admin.quizzes.deleteModal.warning')}`,
			confirmLabel: $t('admin.quizzes.deleteModal.confirm'),
			destructive: true
		});
		if (!ok) return;
		const result = await deleteQuiz(quiz.id);
		if (result.success) {
			toast.success($t('admin.quizzes.toast.deleted', { values: { title: quiz.title } }));
			onChanged();
			void adminBadges.refresh();
			onClose();
		} else {
			toast.error($t('admin.quizzes.toast.deleteError'), { description: translateError(result.error) });
		}
	}
</script>

<Sheet.Root open={!!quizId} onOpenChange={(open) => !open && onClose()}>
	<Sheet.Content class="w-full gap-0 p-0 sm:max-w-xl">
		{#if !quiz}
			<Sheet.Header class="border-b p-6">
				<Sheet.Title>{summary?.title ?? $t('admin.quizzes.sheet.loading')}</Sheet.Title>
				<Sheet.Description class="sr-only">{$t('admin.quizzes.sheet.loading')}</Sheet.Description>
			</Sheet.Header>
			<div class="space-y-4 p-6">
				{#if failed}
					<p class="text-sm text-muted-foreground">{$t('admin.quizzes.toast.loadError')}</p>
					<Button variant="outline" onclick={() => quizId && load(quizId)}>{$t('common.tryAgain')}</Button>
				{:else}
					<Skeleton class="h-28 w-full" />
					<Skeleton class="h-10 w-full" />
					<Skeleton class="h-48 w-full" />
				{/if}
			</div>
		{:else}
			<Sheet.Header class="space-y-0 border-b p-0">
				<div class="relative h-28 overflow-hidden bg-muted">
					{#if quiz.coverImageUrl || quiz.coverImageThumbUrl}
						<img src={quiz.coverImageUrl ?? quiz.coverImageThumbUrl} alt="" class="h-full w-full object-cover" />
						<div class="absolute inset-0 bg-gradient-to-t from-background/90 to-transparent"></div>
					{:else}
						<div class="flex h-full items-center justify-center text-muted-foreground">
							<ImageOff class="size-6" aria-hidden="true" />
						</div>
					{/if}
				</div>
				<div class="space-y-2 px-6 pt-3 pb-4">
					<div class="flex flex-wrap items-center gap-2 pr-6">
						<QuizStatusBadge status={quiz.publicationStatus} />
						{#if quiz.style}
							<span class="text-xs text-muted-foreground">{$t(`quizStyle.${quiz.style.toLowerCase()}.name`)}</span>
						{/if}
					</div>
					<Sheet.Title class="text-lg leading-snug">{quiz.title}</Sheet.Title>
					<Sheet.Description>
						{summary?.ownerDisplayName ?? quiz.ownerDisplayName ?? summary?.ownerName ?? $t('admin.quizzes.systemOwner')}
						{#if quiz.createdAt}· {formatDateTime(quiz.createdAt, lang)}{/if}
					</Sheet.Description>
				</div>
			</Sheet.Header>

			<!-- Primary actions -->
			<div class="flex flex-wrap items-center gap-2 border-b px-6 py-3">
				{#if quiz.publicationStatus === 'PendingApproval'}
					<Button size="sm" onclick={approve} disabled={busy !== null}>
						{#if busy === 'approve'}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{:else}<Check class="size-4" aria-hidden="true" />{/if}
						{$t('admin.quizzes.actions.approve')}
					</Button>
					<Button size="sm" variant="outline" onclick={() => (rejecting = !rejecting)} disabled={busy !== null} aria-expanded={rejecting}>
						<X class="size-4" aria-hidden="true" />{$t('admin.quizzes.actions.reject')}
					</Button>
				{:else if quiz.publicationStatus === 'Approved'}
					<Button size="sm" variant="outline" onclick={unpublish} disabled={busy !== null}>
						{#if busy === 'unpublish'}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{:else}<EyeOff class="size-4" aria-hidden="true" />{/if}
						{$t('admin.quizzes.actions.unpublish')}
					</Button>
				{/if}
				<Button size="sm" variant="ghost" href={`/quiz/${quiz.id}?preview=1`} target="_blank">
					<ExternalLink class="size-4" aria-hidden="true" />{$t('admin.quizzes.actions.preview')}
				</Button>
				<Button size="sm" variant="ghost" href={`/quizzes/${quiz.id}`}>
					<Pencil class="size-4" aria-hidden="true" />{$t('admin.quizzes.actions.openEditor')}
				</Button>
			</div>

			{#if rejecting}
				<form
					class="space-y-2 border-b bg-muted/30 px-6 py-4"
					onsubmit={(e) => {
						e.preventDefault();
						void reject();
					}}
				>
					<Label for="reject-reason">{$t('admin.quizzes.rejectModal.reasonLabel')}</Label>
					<Textarea id="reject-reason" rows={3} placeholder={$t('admin.quizzes.rejectModal.reasonPlaceholder')} bind:value={rejectReason} />
					<div class="flex justify-end gap-2">
						<Button type="button" size="sm" variant="ghost" onclick={() => (rejecting = false)}>{$t('common.cancel')}</Button>
						<Button type="submit" size="sm" variant="destructive" disabled={!rejectReason.trim() || busy !== null}>
							{#if busy === 'reject'}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
							{$t('admin.quizzes.rejectModal.confirm')}
						</Button>
					</div>
				</form>
			{/if}

			<ScrollArea class="min-h-0 flex-1">
				<div class="space-y-5 p-6">
					<dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.quizzes.table.songs')}</dt>
							<dd class="text-lg font-semibold tabular-nums">{songCount}</dd>
						</div>
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.quizzes.table.plays')}</dt>
							<dd class="text-lg font-semibold tabular-nums">{summary?.plays ?? '–'}</dd>
						</div>
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.quizzes.table.rating')}</dt>
							<dd class="flex items-center gap-1 text-lg font-semibold tabular-nums">
								{#if quiz.ratingAverage}
									<Star class="size-4 fill-warning text-warning" aria-hidden="true" />{quiz.ratingAverage.toFixed(1)}
									<span class="text-xs font-normal text-muted-foreground">({quiz.ratingCount ?? 0})</span>
								{:else}–{/if}
							</dd>
						</div>
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.quizzes.table.reports')}</dt>
							<dd class="text-lg font-semibold tabular-nums">
								{#if summary?.openReports}
									<a href={`/admin/reports?search=${encodeURIComponent(quiz.title)}`} class="text-destructive hover:underline">{summary.openReports}</a>
								{:else}{summary?.openReports ?? '–'}{/if}
							</dd>
						</div>
					</dl>

					{#if quiz.publicationStatus === 'PendingApproval'}
						<div class="rounded-lg border p-3">
							<p class="text-sm font-medium">{$t('admin.quizzes.sheet.aiReview')}</p>
							<ModerationReviewSummary quizId={quiz.id} {review} />
						</div>
					{/if}

					{#if quiz.rejectionReason && quiz.publicationStatus === 'Rejected'}
						<div class="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
							<p class="font-medium">{$t('admin.quizzes.sheet.rejectionReason')}</p>
							<p class="text-muted-foreground">{quiz.rejectionReason}</p>
						</div>
					{/if}

					<Tabs.Root bind:value={tab}>
						<Tabs.List class="w-full">
							<Tabs.Trigger value="content" class="flex-1">{$t('admin.quizzes.sheet.content')}</Tabs.Trigger>
							<Tabs.Trigger value="details" class="flex-1">{$t('admin.quizzes.sheet.details')}</Tabs.Trigger>
						</Tabs.List>

						<Tabs.Content value="content" class="pt-3">
							{#if missingPreviews > 0}
								<p class="mb-3 flex items-center gap-2 rounded-md bg-warning/10 px-3 py-2 text-sm">
									<VolumeX class="size-4 shrink-0" aria-hidden="true" />
									{$t('admin.quizzes.sheet.missingPreviews', { values: { count: missingPreviews } })}
								</p>
							{/if}
							<Accordion.Root type="multiple" value={quiz.sections.length === 1 ? [quiz.sections[0].id] : []} class="rounded-lg border">
								{#each quiz.sections as section, i (section.id)}
									<Accordion.Item value={section.id} class="px-3 last:border-b-0">
										<Accordion.Trigger class="py-3 hover:no-underline">
											<span class="flex min-w-0 items-center gap-2 text-left">
												<span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs tabular-nums">{i + 1}</span>
												<span class="truncate">{section.title}</span>
												<span class="shrink-0 text-xs font-normal text-muted-foreground">
													{$t('admin.quizzes.sheet.songCount', { values: { count: section.questions.length } })}
												</span>
											</span>
										</Accordion.Trigger>
										<Accordion.Content>
											<ol class="space-y-2 pb-2">
												{#each section.questions as question, j (question.id)}
													<li class="rounded-md bg-muted/40 p-2.5 text-sm">
														<div class="flex items-start gap-2">
															<span class="w-5 shrink-0 text-xs text-muted-foreground tabular-nums">{j + 1}.</span>
															<div class="min-w-0 flex-1 space-y-1">
																{#if question.song}
																	<p class="flex items-center gap-1.5 text-xs text-muted-foreground">
																		<Music class="size-3 shrink-0" aria-hidden="true" />
																		<span class="truncate">{question.song.artist} – {question.song.title}{question.song.year ? ` (${question.song.year})` : ''}</span>
																		{#if !question.song.previewUrl}
																			<VolumeX class="size-3 shrink-0 text-warning" aria-label={$t('admin.quizzes.sheet.noPreview')} />
																		{/if}
																	</p>
																{/if}
																<p>{question.question}</p>
																<p class="text-xs"><span class="text-muted-foreground">{$t('admin.reports.answer')}</span> <span class="font-medium">{question.answer}</span></p>
															</div>
														</div>
													</li>
												{/each}
											</ol>
										</Accordion.Content>
									</Accordion.Item>
								{/each}
							</Accordion.Root>
						</Tabs.Content>

						<Tabs.Content value="details" class="space-y-6 pt-3">
							{#if quiz.theme || quiz.generationGuidance}
								<!-- What the backoffice generation was asked for -->
								<dl class="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
									{#if quiz.theme}
										<div class="flex gap-2">
											<dt class="text-muted-foreground">{$t('seasons.generator.theme')}:</dt>
											<dd class="font-medium">{$t(`seasons.${quiz.theme}.name`)}</dd>
										</div>
									{/if}
									{#if quiz.generationGuidance}
										<div class="space-y-1">
											<dt class="text-muted-foreground">{$t('seasons.generator.guidance')}</dt>
											<dd class="whitespace-pre-wrap">{quiz.generationGuidance}</dd>
										</div>
									{/if}
								</dl>
							{/if}
							<form class="space-y-3" onsubmit={saveDetails}>
								<div class="space-y-1.5">
									<Label for="quiz-title">{$t('admin.quizzes.editModal.titleLabel')}</Label>
									<Input id="quiz-title" bind:value={edit.title} />
								</div>
								<div class="space-y-1.5">
									<Label for="quiz-description">{$t('admin.quizzes.editModal.descriptionLabel')}</Label>
									<Textarea id="quiz-description" rows={3} bind:value={edit.description} />
								</div>
								<div class="grid gap-3 sm:grid-cols-2">
									<div class="space-y-1.5">
										<Label for="quiz-decisive-q">{$t('admin.quizzes.editModal.decisiveQuestionLabel')}</Label>
										<Input id="quiz-decisive-q" bind:value={edit.decisiveQuestion} />
									</div>
									<div class="space-y-1.5">
										<Label for="quiz-decisive-a">{$t('admin.quizzes.editModal.decisiveAnswerLabel')}</Label>
										<Input id="quiz-decisive-a" bind:value={edit.decisiveAnswer} />
									</div>
								</div>
								<div class="flex justify-end">
									<Button type="submit" size="sm" disabled={busy !== null || !edit.title.trim()}>
										{#if busy === 'save'}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
										{$t('common.save')}
									</Button>
								</div>
							</form>

							<div class="flex items-center justify-between gap-3 rounded-lg border p-3">
								<div class="flex items-center gap-3">
									<div class="h-12 w-20 overflow-hidden rounded bg-muted">
										{#if quiz.coverImageThumbUrl}
											<img src={quiz.coverImageThumbUrl} alt="" class="h-full w-full object-cover" />
										{/if}
									</div>
									<div class="text-sm">
										<p class="font-medium">{$t('admin.quizzes.editModal.coverImage')}</p>
										{#if quiz.coverImageAuthor}
											<p class="text-xs text-muted-foreground">{quiz.coverImageAuthor}</p>
										{/if}
									</div>
								</div>
								<Button size="sm" variant="outline" onclick={regenerateCover} disabled={busy !== null}>
									{#if busy === 'cover'}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{:else}<RefreshCw class="size-4" aria-hidden="true" />{/if}
									{$t('admin.quizzes.editModal.regenerateCoverImage')}
								</Button>
							</div>

							<div class="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 p-3">
								<div class="text-sm">
									<p class="font-medium">{$t('admin.quizzes.deleteModal.title')}</p>
									<p class="text-xs text-muted-foreground">{$t('admin.quizzes.deleteModal.warning')}</p>
								</div>
								<Button size="sm" variant="destructive" onclick={remove}>
									<Trash2 class="size-4" aria-hidden="true" />{$t('admin.quizzes.actions.delete')}
								</Button>
							</div>
						</Tabs.Content>
					</Tabs.Root>
				</div>
			</ScrollArea>
		{/if}
	</Sheet.Content>
</Sheet.Root>
