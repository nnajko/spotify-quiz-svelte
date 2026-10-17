<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { trackFunnel } from '$lib/analytics';
	import { getNextQuizzes, getRandomPublicQuiz } from '$lib/api/quizzes';
	import { coverImage } from '$lib/utils/cover-image';
	import type { PublicQuizSummary, QuizKind } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { ArrowRight, Dices, Lightbulb, Music, Play } from '@lucide/svelte';

	/** "Nästa quiz" after a solo round: one suggested quiz to play right away, two alternatives and "Slumpa". */
	interface Props {
		quizId: string;
		kind: QuizKind;
		class?: string;
	}

	let { quizId, kind, class: className = '' }: Props = $props();

	let items = $state<PublicQuizSummary[] | null>(null);
	let shuffling = $state(false);

	const primary = $derived(items?.[0] ?? null);
	const alternatives = $derived(items?.slice(1, 3) ?? []);

	onMount(async () => {
		const result = await getNextQuizzes(quizId, kind);
		items = result.success ? result.data.items : [];
	});

	const playHref = (id: string) => `/play/${id}?start=1`;

	function picked(source: 'next' | 'next_alt' | 'random', id: string) {
		trackFunnel('play_pick', { source, kind, quiz_id: id });
	}

	async function shuffle() {
		if (shuffling) return;
		shuffling = true;
		const result = await getRandomPublicQuiz(kind);
		shuffling = false;
		if (result.success && result.data.quizId !== quizId) {
			picked('random', result.data.quizId);
			await goto(playHref(result.data.quizId));
		} else if (primary) {
			picked('next', primary.id);
			await goto(playHref(primary.id));
		}
	}

	function count(quiz: PublicQuizSummary) {
		return quiz.kind === 'Trivia'
			? $t('nextQuiz.questions', { values: { count: quiz.questionCount } })
			: $t('nextQuiz.songs', { values: { count: quiz.questionCount } });
	}
</script>

{#if items === null}
	<section class="space-y-3 rounded-2xl border p-5 {className}" aria-busy="true">
		<Skeleton class="h-5 w-32" />
		<Skeleton class="h-14 w-full" />
	</section>
{:else if primary}
	<section class="space-y-4 rounded-2xl border bg-card p-5 {className}" aria-labelledby="next-quiz-title">
		<h2 id="next-quiz-title" class="text-lg font-bold">{$t('nextQuiz.title')}</h2>

		<a
			href={playHref(primary.id)}
			onclick={() => picked('next', primary.id)}
			class="group flex items-center gap-4 rounded-xl border border-primary/40 bg-primary/5 p-3 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			{@render cover(primary, 'size-16')}
			<div class="min-w-0 flex-1">
				<p class="text-xs font-semibold uppercase tracking-wider text-primary">{$t('nextQuiz.playNext')}</p>
				<p class="truncate text-base font-bold">{primary.title}</p>
				<p class="truncate text-sm text-muted-foreground">{count(primary)} · {primary.creatorName}</p>
			</div>
			<span class="hidden shrink-0 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground sm:inline-flex">
				<Play class="size-4" aria-hidden="true" />{$t('nextQuiz.play')}
			</span>
			<Play class="size-6 shrink-0 text-primary sm:hidden" aria-hidden="true" />
		</a>

		{#if alternatives.length > 0}
			<ul class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each alternatives as quiz (quiz.id)}
					<li class="min-w-0">
						<a
							href={playHref(quiz.id)}
							onclick={() => picked('next_alt', quiz.id)}
							class="flex min-h-14 items-center gap-3 rounded-lg border p-2 transition-colors hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							{@render cover(quiz, 'size-10')}
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">{quiz.title}</p>
								<p class="truncate text-xs text-muted-foreground">{count(quiz)}</p>
							</div>
							<ArrowRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<Button variant="ghost" size="sm" class="w-full sm:w-auto" onclick={shuffle} disabled={shuffling}>
			<Dices class="mr-2 size-4" aria-hidden="true" />
			{$t('nextQuiz.shuffle')}
		</Button>
	</section>
{/if}

{#snippet cover(quiz: PublicQuizSummary, size: string)}
	<div class="{size} shrink-0 overflow-hidden rounded-lg bg-muted">
		{#if quiz.coverImageThumbUrl}
			<img {...coverImage(quiz.coverImageThumbUrl, [96, 192], '64px')} alt="" class="h-full w-full object-cover" loading="lazy" />
		{:else}
			<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
				{#if quiz.kind === 'Trivia'}
					<Lightbulb class="size-5 text-muted-foreground/70" aria-hidden="true" />
				{:else}
					<Music class="size-5 text-muted-foreground/70" aria-hidden="true" />
				{/if}
			</div>
		{/if}
	</div>
{/snippet}
