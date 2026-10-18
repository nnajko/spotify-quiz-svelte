<script lang="ts">
	import { t } from '$lib/i18n';
	import { feedback, type FeedbackSource } from '$lib/stores/feedback.svelte';
	import { MessageSquareHeart } from '@lucide/svelte';

	/** A quiet "Tyck till om Quizlas" link for the end of a game. */
	let { source, class: className = '' }: { source: FeedbackSource; class?: string } = $props();
</script>

<button
	type="button"
	class="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline {className}"
	onclick={() => feedback.show(source)}
>
	<MessageSquareHeart class="size-4" aria-hidden="true" />
	{$t('feedback.afterGame')}
</button>
