<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { trackFunnel } from '$lib/analytics';
	import { isArtistMatch } from '$lib/utils/fuzzy-match';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Progress } from '$lib/components/ui/progress';
	import PreviewPlayer from './PreviewPlayer.svelte';
	import { Play, Check, X, Sparkles, RotateCcw, Music } from '@lucide/svelte';
	import type { DemoQuizData } from './demo-quiz';

	let { demo }: { demo: DemoQuizData } = $props();

	type Phase = 'intro' | 'question' | 'reveal' | 'done';

	let phase = $state<Phase>('intro');
	let index = $state(0);
	let artistInput = $state('');
	let answerInput = $state('');
	let artistCorrect = $state(false);
	let answerCorrect = $state(false);
	let score = $state(0);

	const total = $derived(demo.questions.length);
	const maxScore = $derived(total * 2);
	const current = $derived(demo.questions[index]);
	const createHref = $derived(auth.isAuthenticated ? '/skapa' : `/register?ref=demo&redirectTo=${encodeURIComponent('/skapa')}`);

	let artistField = $state<HTMLInputElement | null>(null);

	function start() {
		phase = 'question';
		index = 0;
		score = 0;
		resetInputs();
		trackFunnel('demo_start', { quiz_id: demo.id });
	}

	function resetInputs() {
		artistInput = '';
		answerInput = '';
		artistCorrect = false;
		answerCorrect = false;
	}

	function submit(e: Event) {
		e.preventDefault();
		artistCorrect = isArtistMatch(artistInput, current.artist);
		// Answers are free text, so allow the same small typos as for artist names.
		answerCorrect = isArtistMatch(answerInput, current.answer);
		score += Number(artistCorrect) + Number(answerCorrect);
		phase = 'reveal';
	}

	function next() {
		if (index + 1 < total) {
			index += 1;
			resetInputs();
			phase = 'question';
			queueMicrotask(() => artistField?.focus());
		} else {
			phase = 'done';
			trackFunnel('demo_complete', { quiz_id: demo.id, score, max_score: maxScore });
		}
	}

	const resultKey = $derived(
		score >= maxScore * 0.75 ? 'home.demo.resultGreat' : score >= maxScore / 3 ? 'home.demo.resultOk' : 'home.demo.resultLow'
	);
</script>

<div class="relative">
	<div class="absolute -inset-4 -z-10 rounded-3xl bg-primary/10 blur-2xl" aria-hidden="true"></div>
	<section
		class="rounded-2xl border bg-card p-5 text-left shadow-lg sm:p-6"
		aria-labelledby="demo-title"
		aria-live="polite"
	>
		{#if phase === 'intro'}
			<p class="mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
				<Sparkles class="h-3.5 w-3.5" aria-hidden="true" />
				{$t('home.demo.badge')}
			</p>
			<h2 id="demo-title" class="text-xl font-bold tracking-tight sm:text-2xl">{$t('home.demo.title')}</h2>
			<p class="mt-2 text-sm text-muted-foreground">
				{$t('home.demo.intro', { values: { count: total, title: demo.title } })}
			</p>
			<ol class="mt-4 space-y-2 text-sm">
				{#each ['step1', 'step2', 'step3'] as key, i (key)}
					<li class="flex items-center gap-3">
						<span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span>
						{$t(`home.demo.${key}`)}
					</li>
				{/each}
			</ol>
			<Button size="lg" class="mt-5 w-full gap-2" onclick={start}>
				<Play class="h-4 w-4" aria-hidden="true" />
				{$t('home.demo.start')}
			</Button>
		{:else if phase === 'done'}
			<div class="text-center">
				<h2 id="demo-title" class="text-sm font-medium text-muted-foreground">{$t('home.demo.resultHeading')}</h2>
				<p class="mt-1 text-4xl font-bold tabular-nums">
					{score}<span class="text-xl text-muted-foreground">/{maxScore}</span>
				</p>
				<p class="mt-2 text-sm text-muted-foreground">{$t(resultKey)}</p>
			</div>
			<p class="mt-5 text-center text-sm font-medium">{$t('home.demo.pitch')}</p>
			<div class="mt-3 flex flex-col gap-2">
				<Button href={createHref} size="lg" class="h-auto min-h-11 whitespace-normal py-2.5">
					{$t('home.demo.ctaCreate')}
				</Button>
				<Button href="/quiz/{demo.id}" variant="outline">
					{$t('home.demo.playFull', { values: { count: demo.questionCount } })}
				</Button>
				<Button variant="ghost" size="sm" class="gap-1.5 text-muted-foreground" onclick={start}>
					<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
					{$t('home.demo.again')}
				</Button>
			</div>
		{:else}
			<div class="mb-4 space-y-2">
				<div class="flex items-center justify-between text-xs text-muted-foreground">
					<h2 id="demo-title" class="flex min-w-0 items-center gap-1.5 truncate">
						<Music class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
						<span class="truncate">{demo.title}</span>
					</h2>
					<span class="shrink-0 tabular-nums">
						{$t('home.demo.progress', { values: { current: index + 1, total } })}
					</span>
				</div>
				<Progress value={((index + (phase === 'reveal' ? 1 : 0)) / total) * 100} class="h-1.5" />
			</div>

			{#key index}
				<PreviewPlayer
					previewUrl={current.previewUrl}
					spotifyTrackId={current.spotifyTrackId}
					songTitle={current.title}
					songArtist={current.artist}
					compact
					hideTrackInfo={phase === 'question'}
					hideSpotifyLink={phase === 'question'}
				/>
			{/key}

			{#if phase === 'question'}
				<form class="mt-4 space-y-3" onsubmit={submit}>
					<div class="space-y-1.5">
						<Label for="demo-artist">{$t('home.demo.artistLabel')}</Label>
						<Input
							id="demo-artist"
							bind:ref={artistField}
							bind:value={artistInput}
							placeholder={$t('home.demo.artistPlaceholder')}
							autocomplete="off"
						/>
					</div>
					<div class="space-y-1.5">
						<Label for="demo-answer">{current.question}</Label>
						<Input
							id="demo-answer"
							bind:value={answerInput}
							placeholder={$t('home.demo.answerPlaceholder')}
							autocomplete="off"
						/>
					</div>
					<Button type="submit" class="w-full">{$t('home.demo.submit')}</Button>
				</form>
			{:else}
				<div class="mt-4 space-y-2">
					{#each [{ ok: artistCorrect, label: $t('home.demo.artistLabel'), value: current.artist, given: artistInput }, { ok: answerCorrect, label: current.question, value: current.answer, given: answerInput }] as row (row.label)}
						<div
							class="flex items-start gap-3 rounded-lg border p-3 {row.ok
								? 'border-primary/40 bg-primary/5'
								: 'border-destructive/30 bg-destructive/5'}"
						>
							<span
								class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full {row.ok
									? 'bg-primary text-primary-foreground'
									: 'bg-destructive text-white'}"
							>
								{#if row.ok}
									<Check class="h-3.5 w-3.5" aria-hidden="true" />
								{:else}
									<X class="h-3.5 w-3.5" aria-hidden="true" />
								{/if}
								<span class="sr-only">{row.ok ? $t('home.demo.correct') : $t('home.demo.wrong')}</span>
							</span>
							<div class="min-w-0 text-sm">
								<p class="text-muted-foreground">{row.label}</p>
								<p class="font-semibold">{row.value}</p>
								{#if !row.ok && row.given.trim()}
									<p class="text-xs text-muted-foreground">
										{$t('home.demo.yourAnswer', { values: { answer: row.given.trim() } })}
									</p>
								{/if}
							</div>
						</div>
					{/each}
					<p class="pt-1 text-center text-xs text-muted-foreground">
						{$t('home.demo.song', { values: { title: current.title, artist: current.artist } })}
					</p>
					<Button class="w-full" onclick={next}>
						{index + 1 < total ? $t('home.demo.next') : $t('home.demo.seeResult')}
					</Button>
				</div>
			{/if}
		{/if}
	</section>
</div>
