<script lang="ts">
	import { t } from '$lib/i18n';
	import { Flag } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';

	interface Props {
		quizId: string;
		/** Omit to report the whole quiz. */
		questionId?: string | null;
		/** Short context shown in the dialog, e.g. the question text. */
		context?: string | null;
	}

	let { quizId, questionId = null, context = null }: Props = $props();

	const isQuizReport = $derived(!questionId);

	let open = $state(false);
	// The dialog (and its drawer dependency) is loaded the first time someone opens it.
	let content = $state<Promise<typeof import('./ReportDialogContent.svelte')> | null>(null);

	function openDialog() {
		content ??= import('./ReportDialogContent.svelte');
		open = true;
	}
</script>

<Button
	variant="ghost"
	size="sm"
	class="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
	aria-haspopup="dialog"
	onclick={openDialog}
>
	<Flag class="h-3.5 w-3.5" aria-hidden="true" />
	{isQuizReport ? $t('reports.reportQuiz') : $t('reports.reportQuestion')}
</Button>

{#if content}
	{#await content then { default: ReportDialogContent }}
		<ReportDialogContent {quizId} {questionId} {context} bind:open />
	{/await}
{/if}
