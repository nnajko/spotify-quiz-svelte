<script lang="ts">
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { Flag } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import * as RadioGroup from '$lib/components/ui/radio-group';
	import { Textarea } from '$lib/components/ui/textarea';
	import { translateError } from '$lib/utils/translate-error';
	import {
		reportQuiz,
		QUIZ_REPORT_REASONS,
		MAX_REPORT_COMMENT_LENGTH,
		type QuizReportReason
	} from '$lib/api/reports';

	interface Props {
		quizId: string;
		/** Omit to report the whole quiz. */
		questionId?: string | null;
		/** Short context shown in the dialog, e.g. the question text. */
		context?: string | null;
	}

	let { quizId, questionId = null, context = null }: Props = $props();

	const isQuizReport = $derived(!questionId);
	// Whole-quiz reports are mostly about inappropriate content; question reports about facts.
	const defaultReason = $derived<QuizReportReason>(isQuizReport ? 'Inappropriate' : 'FactuallyWrong');

	let open = $state(false);
	let reason = $state<QuizReportReason>('FactuallyWrong');
	let comment = $state('');
	let isSending = $state(false);
	const groupName = `report-reason-${Math.random().toString(36).slice(2)}`;

	function onOpenChange(next: boolean) {
		open = next;
		if (next) {
			reason = defaultReason;
			comment = '';
		}
	}

	async function submit(event: Event) {
		event.preventDefault();
		if (isSending) return;
		isSending = true;
		const result = await reportQuiz(quizId, {
			questionId,
			reason,
			comment: comment.trim() || null
		});
		isSending = false;
		if (result.success) {
			open = false;
			toast.success($t('reports.thanks'));
		} else {
			toast.error($t('reports.error'), { description: translateError(result.error) });
		}
	}
</script>

<Button
	variant="ghost"
	size="sm"
	class="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
	aria-haspopup="dialog"
	onclick={() => onOpenChange(true)}
>
	<Flag class="h-3.5 w-3.5" aria-hidden="true" />
	{isQuizReport ? $t('reports.reportQuiz') : $t('reports.reportQuestion')}
</Button>

<ResponsiveDialog
	{open}
	{onOpenChange}
	class="sm:max-w-md"
	title={isQuizReport ? $t('reports.dialogTitleQuiz') : $t('reports.dialogTitleQuestion')}
	description={$t('reports.dialogDescription')}
>
		{#if context}
			<p class="rounded-md bg-muted px-3 py-2 text-sm">{context}</p>
		{/if}
		<form class="space-y-4" onsubmit={submit}>
			<div class="space-y-2">
				<p id="{groupName}-label" class="mb-2 text-sm font-medium">{$t('reports.reasonLabel')}</p>
				<RadioGroup.Root
					bind:value={() => reason, (v) => (reason = v as QuizReportReason)}
					name={groupName}
					aria-labelledby="{groupName}-label"
					class="gap-2"
				>
					{#each QUIZ_REPORT_REASONS as option (option)}
						<Label
							for="{groupName}-{option}"
							class="flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
						>
							<RadioGroup.Item value={option} id="{groupName}-{option}" class="mt-0.5" />
							<span>
								<span class="block text-sm font-medium">{$t(`reports.reasons.${option}.label`)}</span>
								<span class="block text-xs text-muted-foreground">{$t(`reports.reasons.${option}.hint`)}</span>
							</span>
						</Label>
					{/each}
				</RadioGroup.Root>
			</div>
			<div class="space-y-2">
				<Label for="{groupName}-comment">{$t('reports.commentLabel')}</Label>
				<Textarea
					id="{groupName}-comment"
					bind:value={comment}
					rows={3}
					maxlength={MAX_REPORT_COMMENT_LENGTH}
					placeholder={$t('reports.commentPlaceholder')}
				/>
				<p class="text-right text-xs text-muted-foreground">{comment.length}/{MAX_REPORT_COMMENT_LENGTH}</p>
			</div>
			<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
				<Button type="button" variant="outline" onclick={() => (open = false)}>{$t('common.cancel')}</Button>
				<Button type="submit" disabled={isSending}>
					{isSending ? $t('reports.sending') : $t('reports.submit')}
				</Button>
			</div>
		</form>
</ResponsiveDialog>
