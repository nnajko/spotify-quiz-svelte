<script lang="ts">
	import { t } from '$lib/i18n';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { MC_OPTIONS } from '$lib/components/mc/options';
	import type { LiveGameHostView } from '$lib/types/live-game';
	import { ChevronLeft, ChevronRight, Eye, Pause, Play, Trophy, Tv, Users } from '@lucide/svelte';

	/** The host-only answer key for the current question (never shown on the TV before the reveal). */
	export interface ControllerQuestion {
		text: string | null;
		answer: string | null;
		artist: string | null;
		songTitle: string | null;
	}

	interface Props {
		view: LiveGameHostView;
		quizTitle: string;
		question: ControllerQuestion | null;
		onNext: () => void;
		onPrevious: () => void;
		onReveal: () => void;
		onStartCountdown: () => void;
		onShowScoreboard: () => void;
		onOpenTv: () => void;
		/** The game is paused ("Pausa"). */
		paused?: boolean;
		onTogglePause?: () => void;
	}

	let {
		view,
		quizTitle,
		question,
		onNext,
		onPrevious,
		onReveal,
		onStartCountdown,
		onShowScoreboard,
		onOpenTv,
		paused = false,
		onTogglePause
	}: Props = $props();

	const isQuestion = $derived(view.phase === 'Question' || view.phase === 'Decisive');
	const connectedPlayers = $derived(view.players.filter((p) => p.connected).length);
	const stageKey = $derived(`tv.controller.stage.${view.phase}`);
	const correctOption = $derived(
		view.options && question?.answer ? view.options.findIndex((o) => o === question.answer) : -1
	);
</script>

<section class="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5" aria-label={$t('tv.controller.label')}>
	<div class="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
		<Tv class="size-6 shrink-0 text-primary" aria-hidden="true" />
		<div class="min-w-0 flex-1">
			<p class="font-semibold">{$t('tv.controller.showingOnTv')}</p>
			<p class="truncate text-sm text-muted-foreground">{quizTitle}</p>
		</div>
		<Button variant="outline" size="sm" class="shrink-0" onclick={onOpenTv}>{$t('tv.controller.manage')}</Button>
	</div>

	<div class="space-y-1">
		<p class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{$t(stageKey)}</p>
		{#if view.currentIndex >= 0 && view.phase !== 'Lobby' && view.phase !== 'Ready'}
			<p class="text-2xl font-bold">
				{$t('host.game.questionOf', { values: { current: view.currentIndex + 1, total: view.totalQuestions } })}
				{#if view.isFinalRound}<Badge class="ml-2 align-middle">{$t('extras.finalBadge')}</Badge>{/if}
			</p>
		{/if}
		<p class="flex items-center gap-2 text-muted-foreground">
			<Users class="size-4" aria-hidden="true" />
			{#if view.phase === 'Question'}
				{$t('live.host.answeredCount', { values: { answered: view.answeredCount, total: view.players.length } })}
			{:else}
				{$t('tv.controller.players', { values: { connected: connectedPlayers, total: view.players.length } })}
			{/if}
		</p>
	</div>

	{#if question && (view.phase === 'Question' || view.phase === 'Reveal')}
		<div class="space-y-1 rounded-xl border bg-card p-4">
			<p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{$t('tv.controller.answerKey')}</p>
			{#if question.text}<p class="text-sm text-muted-foreground">{question.text}</p>{/if}
			{#if correctOption >= 0}
				<p class="text-lg font-bold">
					<span class={MC_OPTIONS[correctOption].text}>{MC_OPTIONS[correctOption].letter}</span>
					{question.answer}
				</p>
			{:else if question.answer}
				<p class="text-lg font-bold">{question.answer}</p>
			{/if}
			{#if question.artist || question.songTitle}
				<p class="text-sm">{[question.songTitle, question.artist].filter(Boolean).join(' · ')}</p>
			{/if}
		</div>
	{/if}

	<div class="mt-auto grid gap-3">
		{#if paused}
			<!-- Paused: the only thing to do is continue (the TV shows the break screen) -->
			<p class="rounded-xl border border-primary/30 bg-primary/5 p-4 text-center font-semibold" role="status">
				{view.resumeAt ? $t('pause.resumingIn') + '…' : $t('pause.body')}
			</p>
			<Button size="lg" class="h-16 text-xl" onclick={onTogglePause} disabled={!!view.resumeAt}>
				<Play class="mr-2 size-6" />{$t('pause.resume')}
			</Button>
		{:else if view.phase === 'Lobby'}
			<Button size="lg" class="h-16 text-xl" onclick={onNext} disabled={view.players.length === 0}>
				<Play class="mr-2 size-6" />{$t('live.host.start')}
			</Button>
		{:else if view.phase === 'Ready'}
			<Button size="lg" class="h-16 text-xl" onclick={onStartCountdown} disabled={view.countdownStarted}>
				<Play class="mr-2 size-6" />{$t('hostStart.startFirst')}
			</Button>
			<Button size="lg" variant="outline" class="h-12" onclick={onPrevious}>
				<ChevronLeft class="mr-1 size-5" />{$t('hostStart.backToLobby')}
			</Button>
		{:else}
			{#if isQuestion}
				<Button size="lg" class="h-16 text-xl" onclick={onReveal}>
					<Eye class="mr-2 size-6" />{$t('live.host.reveal')}
				</Button>
			{:else}
				<Button size="lg" class="h-16 text-xl" onclick={onNext}>
					{$t('live.host.next')}<ChevronRight class="ml-1 size-6" />
				</Button>
			{/if}
			<div class="grid grid-cols-2 gap-3">
				<Button size="lg" variant="outline" class="h-12" onclick={onPrevious} disabled={view.currentIndex <= 0 && !isQuestion}>
					<ChevronLeft class="mr-1 size-5" />{$t('live.host.previous')}
				</Button>
				{#if view.phase === 'Reveal'}
					<Button size="lg" variant="outline" class="h-12" onclick={onShowScoreboard}>
						<Trophy class="mr-2 size-5" />{$t('live.host.showScoreboard')}
					</Button>
				{:else if isQuestion}
					<Button size="lg" variant="outline" class="h-12" onclick={onNext}>
						{$t('live.host.next')}<ChevronRight class="ml-1 size-5" />
					</Button>
				{/if}
			</div>
		{/if}
		{#if !paused && onTogglePause && view.phase !== 'Finished'}
			<Button size="lg" variant="outline" class="h-12" onclick={onTogglePause}>
				<Pause class="mr-2 size-5" />{$t('pause.pause')}
			</Button>
		{/if}
	</div>
</section>
