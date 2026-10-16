<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import ErrorState from '$lib/components/app/ErrorState.svelte';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { getPartyRound } from '$lib/api/party';
	import { translateError } from '$lib/utils/translate-error';
	import { MC_OPTIONS } from '$lib/components/mc/options';
	import type { PartyPrompt, PartyRound, Quiz } from '$lib/types/api';
	import { ChevronLeft, Loader2, Printer } from '@lucide/svelte';

	type View = 'sheet' | 'script';

	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);
	let view = $state<View>(page.url.searchParams.get('view') === 'script' ? 'script' : 'sheet');

	const quizId = $derived(page.params.id ?? '');
	const hasDecisive = $derived(Boolean(quiz?.decisiveQuestion?.trim()));

	/** Party rounds come from the server (wrong options are other songs, songs without clips are skipped). */
	let partyRound = $state<PartyRound | null>(null);

	interface McItem {
		key: string;
		number: number;
		/** Trivia: the question text. Party: null (the prompt says which song/artist). */
		text: string | null;
		prompt: PartyPrompt | null;
		options: string[];
		correctIndex: number;
		song: { title: string; artist: string } | null;
	}

	/**
	 * Frågesport and party are multiple choice: the sheets get A–D options instead of artist and
	 * answer columns. Null for classic music quizzes, which keep their sheets.
	 */
	const mcRounds = $derived.by<{ title: string; items: McItem[] }[] | null>(() => {
		if (!quiz) return null;
		if (quiz.kind === 'Trivia') {
			return quiz.sections.map((section) => ({
				title: section.title,
				items: section.questions
					.filter((q) => q.options?.length === 4)
					.map((q, i) => ({
						key: q.id,
						number: i + 1,
						text: q.question,
						prompt: null,
						options: q.options!,
						correctIndex: q.options!.indexOf(q.answer),
						song: null
					}))
			}));
		}
		if (quiz.isPartyOnly && partyRound) {
			const rounds = new Map<number, { title: string; items: McItem[] }>();
			for (const q of partyRound.questions) {
				const round = rounds.get(q.sectionIndex) ?? { title: q.sectionTitle, items: [] };
				round.items.push({
					key: q.questionId,
					number: round.items.length + 1,
					text: null,
					prompt: q.prompt,
					options: q.options,
					correctIndex: q.correctIndex,
					song: { title: q.songTitle, artist: q.artist }
				});
				rounds.set(q.sectionIndex, round);
			}
			return [...rounds.entries()].sort(([a], [b]) => a - b).map(([, round]) => round);
		}
		return null;
	});

	async function load() {
		isLoading = true;
		loadError = null;
		const result = await getPublicQuiz(quizId);
		if (result.success) {
			quiz = result.data;
			if (quiz.isPartyOnly) {
				const party = await getPartyRound(quizId);
				if (party.success) partyRound = party.data;
				else loadError = translateError(party.error);
			}
		} else {
			loadError = translateError(result.error);
		}
		isLoading = false;
	}

	function setView(next: View) {
		view = next;
		const url = new URL(page.url);
		url.searchParams.set('view', next);
		history.replaceState(history.state, '', url);
	}

	onMount(load);
</script>

<svelte:head>
	<title>{quiz ? `${quiz.title} – ${$t('print.pageTitle')}` : $t('print.pageTitle')} | Quizlas</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<!-- Screen-only toolbar -->
<div class="sticky top-0 z-10 border-b bg-background/95 backdrop-blur print:hidden">
	<div class="mx-auto flex max-w-[210mm] flex-wrap items-center gap-3 px-4 py-3">
		<a
			href={`/quiz/${quizId}?preview=1`}
			class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
		>
			<ChevronLeft class="h-4 w-4" />
			{$t('print.back')}
		</a>
		<div class="ml-auto flex items-center gap-1 rounded-lg border p-1" role="group" aria-label={$t('print.chooseView')}>
			<button
				type="button"
				class="rounded-md px-3 py-1.5 text-sm transition-colors {view === 'sheet'
					? 'bg-primary text-primary-foreground'
					: 'hover:bg-muted'}"
				aria-pressed={view === 'sheet'}
				onclick={() => setView('sheet')}
			>
				{$t('print.answerSheet')}
			</button>
			<button
				type="button"
				class="rounded-md px-3 py-1.5 text-sm transition-colors {view === 'script'
					? 'bg-primary text-primary-foreground'
					: 'hover:bg-muted'}"
				aria-pressed={view === 'script'}
				onclick={() => setView('script')}
			>
				{$t('print.hostScript')}
			</button>
		</div>
		<Button onclick={() => window.print()} disabled={!quiz} class="gap-2">
			<Printer class="h-4 w-4" />
			{$t('print.print')}
		</Button>
	</div>
	{#if view === 'sheet' && quiz}
		<p class="mx-auto max-w-[210mm] px-4 pb-3 text-xs text-muted-foreground">{mcRounds ? $t('print.mcSheetHint') : $t('print.sheetHint')}</p>
	{/if}
</div>

<main class="print-root mx-auto max-w-[210mm] bg-white px-4 py-8 text-black print:max-w-none print:p-0">
	{#if isLoading}
		<div class="flex items-center justify-center py-24 print:hidden">
			<Loader2 class="h-8 w-8 animate-spin text-muted-foreground" />
		</div>
	{:else if loadError !== null || !quiz}
		<div class="print:hidden">
			<ErrorState kind={loadError ? 'generic' : 'not-found'} title={$t('print.loadError')} message={loadError} onRetry={load} backHref="/explore" />
		</div>
	{:else if mcRounds && view === 'sheet'}
		<!-- Multiple choice answer sheet (Frågesport, party): teams circle A–D per question. -->
		<article class="sheet">
			<header class="mb-6 border-b-2 border-black pb-3">
				<p class="text-xs uppercase tracking-widest text-neutral-600">Quizlas · {$t('print.answerSheet')}</p>
				<h1 class="mt-1 text-2xl font-bold">{quiz.title}</h1>
				<div class="mt-4 flex items-end gap-3">
					<span class="font-semibold">{$t('print.teamName')}</span>
					<span class="flex-1 border-b border-black" aria-hidden="true">&nbsp;</span>
					<span class="font-semibold">{$t('print.totalScore')}</span>
					<span class="w-20 border-b border-black" aria-hidden="true">&nbsp;</span>
				</div>
				<p class="mt-3 text-xs text-neutral-700">{$t('print.circleHint')}</p>
			</header>

			{#each mcRounds as round, roundIndex (roundIndex)}
				<section class="round mc-round mb-6">
					<h2 class="mb-2 text-lg font-bold">
						{$t('print.round', { values: { number: roundIndex + 1 } })}: {round.title}
					</h2>
					<ol class="space-y-2">
						{#each round.items as item (item.key)}
							<li class="question rounded border border-black p-2 text-sm">
								<div class="flex items-start gap-2">
									<span class="w-6 shrink-0 font-bold">{item.number}.</span>
									<div class="min-w-0 flex-1">
										<p class="font-medium">{item.text ?? (item.prompt === 'Title' ? $t('mc.whichSong') : $t('mc.whichArtist'))}</p>
										<div class="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1">
											{#each item.options as option, i (i)}
												<p class="flex items-start gap-1.5">
													<span class="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-black text-xs font-bold">{MC_OPTIONS[i]?.letter ?? String.fromCharCode(65 + i)}</span>
													<span class="min-w-0">{option}</span>
												</p>
											{/each}
										</div>
									</div>
									<span class="w-12 shrink-0 border-l border-black pl-2 text-xs text-neutral-600">{$t('print.points')}</span>
								</div>
							</li>
						{/each}
					</ol>
				</section>
			{/each}

			{#if hasDecisive}
				<section class="round mt-8 rounded border-2 border-black p-4">
					<h2 class="font-bold">{$t('print.decisive')}</h2>
					<p class="mt-1 text-sm">{quiz.decisiveQuestion}</p>
					<div class="mt-4 border-b border-black" aria-hidden="true">&nbsp;</div>
				</section>
			{/if}
		</article>
	{:else if mcRounds}
		<!-- Multiple choice host script: question, the four options and the right one marked. -->
		<article>
			<header class="mb-6 border-b-2 border-black pb-3">
				<p class="text-xs uppercase tracking-widest text-neutral-600">Quizlas · {$t('print.hostScript')}</p>
				<h1 class="mt-1 text-2xl font-bold">{quiz.title}</h1>
				{#if quiz.description}
					<p class="mt-2 text-sm text-neutral-700">{quiz.description}</p>
				{/if}
				<p class="mt-2 text-xs text-neutral-600">{$t('print.scriptConfidential')}</p>
			</header>

			{#each mcRounds as round, roundIndex (roundIndex)}
				<section class="round mc-round mb-8">
					<h2 class="mb-3 text-lg font-bold">
						{$t('print.round', { values: { number: roundIndex + 1 } })}: {round.title}
					</h2>
					<ol class="space-y-3">
						{#each round.items as item (item.key)}
							<li class="question rounded border border-neutral-400 p-3 text-sm">
								<div class="flex gap-2">
									<span class="font-bold">{item.number}.</span>
									<div class="min-w-0 flex-1 space-y-1.5">
										<p class="font-medium">{item.text ?? (item.prompt === 'Title' ? $t('mc.whichSong') : $t('mc.whichArtist'))}</p>
										<ul class="grid grid-cols-2 gap-x-4 gap-y-0.5">
											{#each item.options as option, i (i)}
												<li class={i === item.correctIndex ? 'font-bold' : ''}>
													{MC_OPTIONS[i]?.letter ?? String.fromCharCode(65 + i)}. {option}{i === item.correctIndex ? ' ✓' : ''}
												</li>
											{/each}
										</ul>
										<p>
											<span class="font-semibold">{$t('print.correctAnswer')}:</span>
											{MC_OPTIONS[item.correctIndex]?.letter ?? ''} – {item.options[item.correctIndex] ?? ''}
										</p>
										{#if item.song}
											<p><span class="font-semibold">{$t('print.song')}:</span> {item.song.title} – {item.song.artist}</p>
										{/if}
									</div>
								</div>
							</li>
						{/each}
					</ol>
				</section>
			{/each}

			{#if hasDecisive}
				<section class="round rounded border-2 border-black p-4 text-sm">
					<h2 class="font-bold">{$t('print.decisive')}</h2>
					<p class="mt-1 font-medium">{quiz.decisiveQuestion}</p>
					<p class="mt-1"><span class="font-semibold">{$t('print.answer')}:</span> {quiz.decisiveAnswer}</p>
				</section>
			{/if}
		</article>
	{:else if view === 'sheet'}
		<!-- Answer sheet: one per team. Teams write artist and answer; the host reads the questions. -->
		<article class="sheet">
			<header class="mb-6 border-b-2 border-black pb-3">
				<p class="text-xs uppercase tracking-widest text-neutral-600">Quizlas · {$t('print.answerSheet')}</p>
				<h1 class="mt-1 text-2xl font-bold">{quiz.title}</h1>
				<div class="mt-4 flex items-end gap-3">
					<span class="font-semibold">{$t('print.teamName')}</span>
					<span class="flex-1 border-b border-black" aria-hidden="true">&nbsp;</span>
					<span class="font-semibold">{$t('print.totalScore')}</span>
					<span class="w-20 border-b border-black" aria-hidden="true">&nbsp;</span>
				</div>
			</header>

			{#each quiz.sections as section, sectionIndex (section.id)}
				<section class="round mb-6">
					<h2 class="mb-2 text-lg font-bold">
						{$t('print.round', { values: { number: sectionIndex + 1 } })}: {section.title}
					</h2>
					<table class="w-full border-collapse text-sm">
						<thead>
							<tr>
								<th scope="col" class="w-10 border border-black px-2 py-1 text-left">#</th>
								<th scope="col" class="border border-black px-2 py-1 text-left">{$t('print.artist')}</th>
								<th scope="col" class="border border-black px-2 py-1 text-left">{$t('print.answer')}</th>
								<th scope="col" class="w-14 border border-black px-2 py-1 text-left">{$t('print.points')}</th>
							</tr>
						</thead>
						<tbody>
							{#each section.questions as question, questionIndex (question.id)}
								<tr class="h-9">
									<td class="border border-black px-2 font-semibold">{questionIndex + 1}</td>
									<td class="border border-black"></td>
									<td class="border border-black"></td>
									<td class="border border-black"></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</section>
			{/each}

			{#if hasDecisive}
				<section class="round mt-8 rounded border-2 border-black p-4">
					<h2 class="font-bold">{$t('print.decisive')}</h2>
					<p class="mt-1 text-sm">{quiz.decisiveQuestion}</p>
					<div class="mt-4 border-b border-black" aria-hidden="true">&nbsp;</div>
				</section>
			{/if}
		</article>
	{:else}
		<!-- Host script: everything the quiz master reads out, with the answers. -->
		<article>
			<header class="mb-6 border-b-2 border-black pb-3">
				<p class="text-xs uppercase tracking-widest text-neutral-600">Quizlas · {$t('print.hostScript')}</p>
				<h1 class="mt-1 text-2xl font-bold">{quiz.title}</h1>
				{#if quiz.description}
					<p class="mt-2 text-sm text-neutral-700">{quiz.description}</p>
				{/if}
				<p class="mt-2 text-xs text-neutral-600">{$t('print.scriptConfidential')}</p>
			</header>

			{#each quiz.sections as section, sectionIndex (section.id)}
				<section class="round mb-8">
					<h2 class="text-lg font-bold">
						{$t('print.round', { values: { number: sectionIndex + 1 } })}: {section.title}
					</h2>
					{#if section.description}
						<p class="mb-3 mt-1 text-sm italic text-neutral-700">{section.description}</p>
					{/if}
					<ol class="space-y-3">
						{#each section.questions as question, questionIndex (question.id)}
							<li class="question rounded border border-neutral-400 p-3 text-sm">
								<div class="flex gap-2">
									<span class="font-bold">{questionIndex + 1}.</span>
									<div class="flex-1 space-y-1">
										<p class="font-medium">{question.question}</p>
										<p><span class="font-semibold">{$t('print.answer')}:</span> {question.answer}</p>
										{#if question.song}
											<p>
												<span class="font-semibold">{$t('print.song')}:</span>
												{question.song.title} – {question.song.artist}{#if question.song.year} ({question.song.year}){/if}
											</p>
										{/if}
									</div>
								</div>
							</li>
						{/each}
					</ol>
				</section>
			{/each}

			{#if hasDecisive}
				<section class="round rounded border-2 border-black p-4 text-sm">
					<h2 class="font-bold">{$t('print.decisive')}</h2>
					<p class="mt-1 font-medium">{quiz.decisiveQuestion}</p>
					<p class="mt-1"><span class="font-semibold">{$t('print.answer')}:</span> {quiz.decisiveAnswer}</p>
				</section>
			{/if}
		</article>
	{/if}
</main>

<style>
	@page {
		size: A4;
		margin: 14mm;
	}

	@media print {
		:global(html),
		:global(body) {
			background: white !important;
			color: black !important;
		}

		/* The root layout renders the site banner, toasts and cookie bar as siblings of the page;
		   hide everything except the printable content. */
		:global(body > div > *:not(.print-root):not(:has(.print-root))) {
			display: none !important;
		}

		.round,
		.question {
			break-inside: avoid;
		}

		/* Multiple choice rounds are long: each one starts on a new page. A long round may still
		   break between questions, never inside one. */
		.mc-round {
			break-inside: auto;
		}

		.mc-round + .mc-round {
			break-before: page;
		}

		table {
			page-break-inside: auto;
		}

		tr {
			break-inside: avoid;
		}
	}
</style>
