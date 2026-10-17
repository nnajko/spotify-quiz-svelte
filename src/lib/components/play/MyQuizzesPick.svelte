<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { getQuizzes } from '$lib/api/quizzes';
	import { coverImage } from '$lib/utils/cover-image';
	import { estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import type { Quiz, QuizKind } from '$lib/types/api';
	import { ChevronRight, Lightbulb, Music } from '@lucide/svelte';

	/**
	 * "Dina quiz" in the play wizard: up to four of the signed-in user's own quizzes of the chosen
	 * kind, played the same way as the list below. Hidden for signed-out users and users without any.
	 */
	interface Props {
		kind: QuizKind;
		hrefFor: (quizId: string) => string;
		onpick?: () => void;
	}

	let { kind, hrefFor, onpick }: Props = $props();

	const MAX = 4;

	let all = $state<Quiz[] | null>(null);
	let loading = $state(false);

	const mine = $derived(
		(all ?? [])
			.filter((q) => !q.isPartyOnly && (q.kind ?? 'Music') === kind)
			.sort((a, b) => (b.updatedAt ?? b.createdAt ?? '').localeCompare(a.updatedAt ?? a.createdAt ?? ''))
			.slice(0, MAX)
	);

	onMount(async () => {
		await auth.whenReady();
		if (!auth.isAuthenticated) return;
		loading = true;
		const result = await getQuizzes();
		loading = false;
		all = result.success ? result.data : [];
	});

	function count(quiz: Quiz): number {
		return quiz.sections.reduce((total, section) => total + section.questions.length, 0);
	}
</script>

{#if loading}
	<section class="mb-8" aria-busy="true">
		<Skeleton class="mb-4 h-6 w-32" />
		<Skeleton class="h-20 w-full rounded-xl" />
	</section>
{:else if mine.length > 0}
	<section class="mb-8" aria-labelledby="my-quizzes-title">
		<h2 id="my-quizzes-title" class="mb-4 text-xl font-bold tracking-tight">{$t('playWizard.create.mine')}</h2>
		<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#each mine as quiz (quiz.id)}
				<li class="min-w-0">
					<a
						href={hrefFor(quiz.id)}
						onclick={() => onpick?.()}
						class="group flex items-center gap-3 rounded-xl border bg-card p-2.5 transition-colors hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<div class="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
							{#if quiz.coverImageThumbUrl}
								<img
									{...coverImage(quiz.coverImageThumbUrl, [96, 192], '64px')}
									alt=""
									width="64"
									height="64"
									loading="lazy"
									class="h-full w-full object-cover"
								/>
							{:else}
								{@const Icon = kind === 'Trivia' ? Lightbulb : Music}
								<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
									<Icon class="size-6 text-muted-foreground/60" aria-hidden="true" />
								</div>
							{/if}
						</div>
						<div class="min-w-0 flex-1">
							<p class="line-clamp-2 font-semibold leading-snug group-hover:text-primary">{quiz.title}</p>
							<p class="mt-0.5 truncate text-sm text-muted-foreground">
								{kind === 'Trivia'
									? $t('mc.questionCount', { values: { count: count(quiz) } })
									: $t('ux.quizPage.songs', { values: { count: count(quiz) } })}
								· {$t('quizLength.soloShort', { values: { solo: estimateSoloMinutes(count(quiz)) } })}
							</p>
						</div>
						<ChevronRight class="size-5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}
