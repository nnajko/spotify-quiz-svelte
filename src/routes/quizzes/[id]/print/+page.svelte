<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import ErrorState from '$lib/components/app/ErrorState.svelte';
	import { getPublicQuiz } from '$lib/api/quizzes';
	import { translateError } from '$lib/utils/translate-error';
	import type { Quiz } from '$lib/types/api';
	import { ChevronLeft, Loader2, Printer } from '@lucide/svelte';

	type View = 'sheet' | 'script';

	let quiz = $state<Quiz | null>(null);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);
	let view = $state<View>(page.url.searchParams.get('view') === 'script' ? 'script' : 'sheet');

	const quizId = $derived(page.params.id ?? '');
	const hasDecisive = $derived(Boolean(quiz?.decisiveQuestion?.trim()));

	async function load() {
		isLoading = true;
		loadError = null;
		const result = await getPublicQuiz(quizId);
		if (result.success) {
			quiz = result.data;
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
		<p class="mx-auto max-w-[210mm] px-4 pb-3 text-xs text-muted-foreground">{$t('print.sheetHint')}</p>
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

		table {
			page-break-inside: auto;
		}

		tr {
			break-inside: avoid;
		}
	}
</style>
