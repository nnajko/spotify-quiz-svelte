<script lang="ts">
	import { t } from '$lib/i18n';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import { estimateGuestMinutes, estimateSoloMinutes, QUIZ_LENGTH_SONGS, type QuizLength } from '$lib/utils/quiz-duration';

	interface Props {
		value: QuizLength;
		/** Most songs the user's tier allows; longer options are disabled. */
		maxSongs: number;
		/** Called when the user picks a length themselves. */
		onUserChange?: () => void;
		/** Count songs (music quizzes) or questions (trivia). */
		unit?: 'songs' | 'questions';
	}

	let { value = $bindable(), maxSongs, onUserChange, unit = 'songs' }: Props = $props();

	const options: { value: QuizLength; key: string }[] = [
		{ value: 'Short', key: 'short' },
		{ value: 'Medium', key: 'medium' },
		{ value: 'Long', key: 'long' }
	];

	const songs = $derived(QUIZ_LENGTH_SONGS[value]);
	const anyLocked = $derived(options.some((o) => QUIZ_LENGTH_SONGS[o.value] > maxSongs));
</script>

<div class="space-y-2">
	<p id="quiz-length-label" class="text-sm font-medium">{$t('quizLength.legend')}</p>
	<ToggleGroup.Root
		type="single"
		variant="outline"
		class="w-full"
		aria-labelledby="quiz-length-label"
		{value}
		onValueChange={(next) => {
			// Toggle groups allow deselecting; keep one option selected at all times.
			if (next) {
				value = next as QuizLength;
				onUserChange?.();
			}
		}}
	>
		{#each options as option (option.value)}
			<ToggleGroup.Item
				value={option.value}
				disabled={QUIZ_LENGTH_SONGS[option.value] > maxSongs}
				class="h-auto flex-1 flex-col gap-0 py-2"
			>
				<span class="font-semibold">{$t(`quizLength.${option.key}`)}</span>
				<span class="text-xs text-muted-foreground">
					{$t(unit === 'questions' ? 'mc.questionCount' : 'quizLength.songs', { values: { count: QUIZ_LENGTH_SONGS[option.value] } })}
				</span>
			</ToggleGroup.Item>
		{/each}
	</ToggleGroup.Root>
	<p class="text-xs text-muted-foreground" aria-live="polite">
		{$t('quizLength.estimate', {
			values: { solo: estimateSoloMinutes(songs), guests: estimateGuestMinutes(songs) }
		})}
		{#if anyLocked}
			{$t('quizLength.locked')}
		{/if}
	</p>
</div>
