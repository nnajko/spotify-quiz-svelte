<script lang="ts">
	import { onDestroy } from 'svelte';
	import { t } from '$lib/i18n';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Select from '$lib/components/ui/select';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Switch } from '$lib/components/ui/switch';
	import { Progress } from '$lib/components/ui/progress';
	import QuizStyleSelector from '$lib/components/app/QuizStyleSelector.svelte';
	import QuizLengthSelector from '$lib/components/app/QuizLengthSelector.svelte';
	import { CheckCircle2, ExternalLink, FileText, Loader2, PanelRight, Plus, Sparkles, X, XCircle } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { SEASONS } from '$lib/seasons';
	import { adminGenerateQuiz, previewQuizPrompt } from '$lib/api/seasons';
	import { getPendingQuizzes, getQuiz } from '$lib/api/quizzes';
	import { translateError } from '$lib/utils/translate-error';
	import { QUIZ_LENGTH_SONGS, type QuizLength } from '$lib/utils/quiz-duration';
	import type { QuizStyle } from '$lib/types/api';

	interface Props {
		open: boolean;
		/** Season to preselect as theme and target list (from a season card). */
		season?: string | null;
		onClose: () => void;
		/** Called when a quiz finished generating, e.g. to reload a list. */
		onGenerated?: (quizId: string) => void;
		/** Opens the finished quiz in the admin quiz sheet. */
		onOpenQuiz?: (quizId: string) => void;
	}

	let { open, season = null, onClose, onGenerated, onOpenQuiz }: Props = $props();

	const MAX_PLAYLISTS = 3;
	const MAX_GUIDANCE = 1000;
	const POLL_MS = 4000;
	const PLAYLIST_PATTERN = /(?:https?:\/\/(?:open|play)\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/|spotify:playlist:)?([a-zA-Z0-9]{22})/i;
	const NONE = 'none';

	let playlists = $state<string[]>(['']);
	let style = $state<QuizStyle>('Festive');
	let length = $state<QuizLength>('Medium');
	let theme = $state(NONE);
	let addToSeason = $state(NONE);
	let guidance = $state('');
	let publish = $state(false);

	let submitting = $state(false);
	let phase = $state<'form' | 'generating' | 'done' | 'failed'>('form');
	let quizId = $state<string | null>(null);
	let progress = $state(5);
	let pollTimer: ReturnType<typeof setTimeout> | null = null;

	let promptOpen = $state(false);
	let promptText = $state('');
	let promptLoading = $state(false);

	const exampleCount = 4;
	const validPlaylists = $derived(playlists.map((p) => p.trim()).filter((p) => PLAYLIST_PATTERN.test(p)));
	const canSubmit = $derived(validPlaylists.length > 0 && guidance.length <= MAX_GUIDANCE && !submitting);

	// Each time the sheet opens on the form, start from the season it was opened for.
	let lastOpen = false;
	$effect(() => {
		if (open && !lastOpen && phase === 'form') {
			theme = season ?? NONE;
			addToSeason = season ?? NONE;
			style = season ? 'Festive' : style;
		}
		lastOpen = open;
	});

	function seasonName(slug: string) {
		return slug === NONE ? '' : $t(`seasons.${slug}.name`);
	}

	function addExample(index: number) {
		const text = $t(`seasons.generator.examples.${index}`);
		const next = guidance.trim() ? `${guidance.trim()}\n${text}` : text;
		guidance = next.slice(0, MAX_GUIDANCE);
	}

	function optional(value: string) {
		return value === NONE ? undefined : value;
	}

	async function showPrompt() {
		promptLoading = true;
		const response = await previewQuizPrompt({
			style,
			theme: optional(theme),
			promptGuidance: guidance.trim() || undefined
		});
		promptLoading = false;
		if (!response.success) {
			toast.error($t('seasons.generator.promptFailed'), { description: translateError(response.error) });
			return;
		}
		promptText = response.data.prompt;
		promptOpen = true;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (validPlaylists.length === 0) {
			toast.error($t('seasons.generator.playlistRequired'));
			return;
		}
		if (!canSubmit) return;
		submitting = true;
		const response = await adminGenerateQuiz({
			playlistUrls: validPlaylists,
			style,
			length,
			theme: optional(theme),
			promptGuidance: guidance.trim() || undefined,
			addToSeason: optional(addToSeason),
			publishImmediately: publish
		});
		submitting = false;
		if (!response.success) {
			toast.error($t('seasons.generator.failed'), { description: translateError(response.error) });
			return;
		}
		quizId = response.data.quizId ?? null;
		phase = 'generating';
		progress = 8;
		schedulePoll();
	}

	function schedulePoll() {
		stopPolling();
		pollTimer = setTimeout(poll, POLL_MS);
	}

	function stopPolling() {
		if (pollTimer) clearTimeout(pollTimer);
		pollTimer = null;
	}

	async function poll() {
		if (!quizId) return;
		const pending = await getPendingQuizzes();
		const current = pending.success ? pending.data.find((p) => p.quizId === quizId) : undefined;
		if (current && current.phase !== 'Failed') {
			// Rough progress by phase; generation usually takes 1–2 minutes.
			const floor = current.phase === 'GeneratingQuiz' ? 40 : current.phase === 'ProcessingSongs' ? 20 : 8;
			progress = Math.min(92, Math.max(floor, progress + 4));
			schedulePoll();
			return;
		}
		const quiz = await getQuiz(quizId);
		if (quiz.success) {
			phase = 'done';
			progress = 100;
			onGenerated?.(quizId);
		} else {
			phase = 'failed';
		}
	}

	function reset() {
		stopPolling();
		phase = 'form';
		quizId = null;
		progress = 5;
		playlists = [''];
		guidance = '';
		publish = false;
	}

	function close() {
		// A running generation keeps going server-side; the quiz shows up in the list when done.
		if (phase !== 'generating') reset();
		onClose();
	}

	onDestroy(stopPolling);
</script>

<Sheet.Root {open} onOpenChange={(value) => !value && close()}>
	<Sheet.Content class="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl">
		<Sheet.Header class="border-b p-6">
			<Sheet.Title class="flex items-center gap-2">
				<Sparkles class="h-5 w-5 text-primary" />
				{$t('seasons.generator.title')}
			</Sheet.Title>
			<Sheet.Description>{$t('seasons.generator.description')}</Sheet.Description>
		</Sheet.Header>

		{#if phase === 'form'}
			<form class="space-y-6 p-6" onsubmit={submit}>
				<!-- Playlists -->
				<fieldset class="space-y-2">
					<legend class="text-sm font-medium">{$t('seasons.generator.playlists')}</legend>
					{#each playlists as _, i (i)}
						<div class="flex gap-2">
							<Input
								type="url"
								inputmode="url"
								autocomplete="off"
								placeholder={$t('seasons.generator.playlistPlaceholder')}
								bind:value={playlists[i]}
								aria-label="{$t('seasons.generator.playlists')} {i + 1}"
							/>
							{#if playlists.length > 1}
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label={$t('seasons.generator.removePlaylist')}
									onclick={() => (playlists = playlists.filter((__, j) => j !== i))}
								>
									<X class="h-4 w-4" />
								</Button>
							{/if}
						</div>
					{/each}
					{#if playlists.length < MAX_PLAYLISTS}
						<Button type="button" variant="ghost" size="sm" class="-ml-2" onclick={() => (playlists = [...playlists, ''])}>
							<Plus class="h-4 w-4" />
							{$t('seasons.generator.addPlaylist')}
						</Button>
					{/if}
				</fieldset>

				<!-- Both selectors render their own labels -->
				<QuizStyleSelector bind:value={style} />
				<QuizLengthSelector bind:value={length} maxSongs={QUIZ_LENGTH_SONGS.Long} />

				<div class="grid gap-4 sm:grid-cols-2">
					<div class="space-y-2">
						<Label for="ai-theme">{$t('seasons.generator.theme')}</Label>
						<Select.Root type="single" bind:value={theme}>
							<Select.Trigger id="ai-theme" class="w-full">
								{theme === NONE ? $t('seasons.generator.themeNone') : seasonName(theme)}
							</Select.Trigger>
							<Select.Content>
								<Select.Item value={NONE} label={$t('seasons.generator.themeNone')}>{$t('seasons.generator.themeNone')}</Select.Item>
								{#each SEASONS as s (s.slug)}
									<Select.Item value={s.slug} label={seasonName(s.slug)}>{seasonName(s.slug)}</Select.Item>
								{/each}
							</Select.Content>
						</Select.Root>
					</div>
					<div class="space-y-2">
						<Label for="ai-season">{$t('seasons.generator.addToSeason')}</Label>
						<Select.Root type="single" bind:value={addToSeason}>
							<Select.Trigger id="ai-season" class="w-full">
								{addToSeason === NONE ? $t('seasons.generator.seasonNone') : seasonName(addToSeason)}
							</Select.Trigger>
							<Select.Content>
								<Select.Item value={NONE} label={$t('seasons.generator.seasonNone')}>{$t('seasons.generator.seasonNone')}</Select.Item>
								{#each SEASONS as s (s.slug)}
									<Select.Item value={s.slug} label={seasonName(s.slug)}>{seasonName(s.slug)}</Select.Item>
								{/each}
							</Select.Content>
						</Select.Root>
					</div>
				</div>

				<!-- Guidance -->
				<div class="space-y-2">
					<div class="flex items-baseline justify-between gap-2">
						<Label for="ai-guidance">{$t('seasons.generator.guidance')}</Label>
						<span class="text-xs tabular-nums {guidance.length > MAX_GUIDANCE ? 'text-destructive' : 'text-muted-foreground'}">
							{$t('seasons.generator.counter', { values: { count: guidance.length, max: MAX_GUIDANCE } })}
						</span>
					</div>
					<Textarea
						id="ai-guidance"
						rows={4}
						maxlength={MAX_GUIDANCE}
						placeholder={$t('seasons.generator.guidancePlaceholder')}
						bind:value={guidance}
						aria-describedby="ai-guidance-hint"
					/>
					<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label={$t('seasons.generator.examplesLabel')}>
						{#each { length: exampleCount } as __, i (i)}
							<button
								type="button"
								class="rounded-full border bg-muted/50 px-2.5 py-1 text-xs transition-colors hover:border-primary/50 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								onclick={() => addExample(i)}
							>
								+ {$t(`seasons.generator.examples.${i}`)}
							</button>
						{/each}
					</div>
					<p id="ai-guidance-hint" class="text-xs text-muted-foreground">{$t('seasons.generator.guidanceHint')}</p>
				</div>

				<div class="flex items-start justify-between gap-4 rounded-lg border p-4">
					<div class="space-y-1">
						<Label for="ai-publish">{$t('seasons.generator.publish')}</Label>
						<p class="text-xs text-muted-foreground">{$t('seasons.generator.publishHint')}</p>
					</div>
					<Switch id="ai-publish" bind:checked={publish} />
				</div>

				<div class="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-between">
					<Button type="button" variant="outline" onclick={showPrompt} disabled={promptLoading}>
						{#if promptLoading}<Loader2 class="h-4 w-4 animate-spin" />{:else}<FileText class="h-4 w-4" />{/if}
						{$t('seasons.generator.previewPrompt')}
					</Button>
					<Button type="submit" disabled={!canSubmit}>
						{#if submitting}<Loader2 class="h-4 w-4 animate-spin" />{:else}<Sparkles class="h-4 w-4" />{/if}
						{$t('seasons.generator.submit')}
					</Button>
				</div>
			</form>
		{:else}
			<div class="space-y-6 p-6" aria-live="polite">
				{#if phase === 'generating'}
					<div class="flex items-center gap-3">
						<Loader2 class="h-5 w-5 animate-spin text-primary" />
						<p class="font-medium">{$t('seasons.generator.generating')}</p>
					</div>
					<Progress value={progress} max={100} />
					<p class="text-sm text-muted-foreground">{$t('seasons.generator.generatingHint')}</p>
				{:else if phase === 'done' && quizId}
					<div class="flex items-center gap-3">
						<CheckCircle2 class="h-6 w-6 text-primary" />
						<p class="text-lg font-semibold">{$t('seasons.generator.done')}</p>
					</div>
					<div class="flex flex-col gap-2 sm:flex-row">
						{#if onOpenQuiz}
							<Button onclick={() => quizId && onOpenQuiz?.(quizId)}>
								<PanelRight class="h-4 w-4" />
								{$t('seasons.generator.openQuiz')}
							</Button>
						{:else}
							<Button href="/admin/quizzes?quiz={quizId}">
								<PanelRight class="h-4 w-4" />
								{$t('seasons.generator.openQuiz')}
							</Button>
						{/if}
						<Button variant="outline" href="/quizzes/{quizId}">
							<ExternalLink class="h-4 w-4" />
							{$t('seasons.generator.openEditor')}
						</Button>
					</div>
					<Button variant="ghost" onclick={reset}>{$t('seasons.generator.another')}</Button>
				{:else}
					<div class="flex items-center gap-3">
						<XCircle class="h-6 w-6 text-destructive" />
						<p class="text-lg font-semibold">{$t('seasons.generator.failed')}</p>
					</div>
					<Button variant="outline" onclick={reset}>{$t('seasons.generator.another')}</Button>
				{/if}
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<Dialog.Root bind:open={promptOpen}>
	<Dialog.Content class="max-h-[85vh] sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>{$t('seasons.generator.promptTitle')}</Dialog.Title>
			<Dialog.Description>{$t('seasons.generator.promptNote')}</Dialog.Description>
		</Dialog.Header>
		<pre class="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-md border bg-muted/50 p-4 text-xs leading-relaxed">{promptText}</pre>
	</Dialog.Content>
</Dialog.Root>
