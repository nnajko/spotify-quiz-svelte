<script lang="ts">
	import { t } from '$lib/i18n';
	import type { QuizStyle } from '$lib/types/api';
	import * as RadioGroup from '$lib/components/ui/radio-group';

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

<div class="space-y-2">
	<p id="quiz-style-label" class="text-sm font-medium">{$t('quizStyle.legend')}</p>
	<RadioGroup.Root
		bind:value={() => value, (v) => (value = v as QuizStyle)}
		name="quiz-style"
		aria-labelledby="quiz-style-label"
		class="grid gap-2 sm:grid-cols-3"
	>
		{#each options as option (option.value)}
			<label
				for="quiz-style-{option.value}"
				class="flex cursor-pointer items-start gap-3 rounded-lg border-2 p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring sm:flex-col sm:gap-1 {value ===
				option.value
					? 'border-primary bg-primary/5'
					: 'border-border hover:border-primary/50'}"
			>
				<!-- Keeps the card look: the radio itself is visually hidden but focusable -->
				<RadioGroup.Item value={option.value} id="quiz-style-{option.value}" class="sr-only" />
				<span class="text-2xl leading-none" aria-hidden="true">{option.emoji}</span>
				<span class="min-w-0">
					<span class="block font-semibold">{$t(`quizStyle.${option.key}.name`)}</span>
					<span class="block text-sm text-muted-foreground">{$t(`quizStyle.${option.key}.description`)}</span>
				</span>
			</label>
		{/each}
	</RadioGroup.Root>
</div>
