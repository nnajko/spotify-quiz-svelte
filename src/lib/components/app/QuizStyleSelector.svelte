<script lang="ts">
	import { t } from '$lib/i18n';
	import type { QuizStyle } from '$lib/types/api';

	interface Props {
		value: QuizStyle;
	}

	let { value = $bindable() }: Props = $props();

	const options: { value: QuizStyle; emoji: string; key: string }[] = [
		{ value: 'Festive', emoji: '🎉', key: 'festive' },
		{ value: 'Classic', emoji: '🎵', key: 'classic' },
		{ value: 'Nerdy', emoji: '🤓', key: 'nerdy' }
	];
</script>

<fieldset class="space-y-2">
	<legend class="text-sm font-medium">{$t('quizStyle.legend')}</legend>
	<div class="grid gap-2 sm:grid-cols-3">
		{#each options as option (option.value)}
			<label
				class="flex cursor-pointer items-start gap-3 rounded-lg border-2 p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring sm:flex-col sm:gap-1 {value ===
				option.value
					? 'border-primary bg-primary/5'
					: 'border-border hover:border-primary/50'}"
			>
				<input type="radio" name="quiz-style" value={option.value} bind:group={value} class="sr-only" />
				<span class="text-2xl leading-none" aria-hidden="true">{option.emoji}</span>
				<span class="min-w-0">
					<span class="block font-semibold">{$t(`quizStyle.${option.key}.name`)}</span>
					<span class="block text-sm text-muted-foreground">{$t(`quizStyle.${option.key}.description`)}</span>
				</span>
			</label>
		{/each}
	</div>
</fieldset>
