<script lang="ts">
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { trackFunnel, trackQuizCreate } from '$lib/analytics';
	import { generateQuiz } from '$lib/api/quizzes';
	import { generateTriviaQuiz } from '$lib/api/trivia';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import QuizStyleSelector from '$lib/components/app/QuizStyleSelector.svelte';
	import QuizLengthSelector from '$lib/components/app/QuizLengthSelector.svelte';
	import { QUIZ_LENGTH_SONGS, type QuizLength } from '$lib/utils/quiz-duration';
	import type { QuizStyle } from '$lib/types/api';
	import { getPlaylistPreview } from '$lib/api/playlists';
	import { page } from '$app/state';
	import { getSeason, type Season } from '$lib/seasons';
	import { credits } from '$lib/stores/credits.svelte';
	import { generations } from '$lib/stores/generations.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Accordion from '$lib/components/ui/accordion';
	import * as Alert from '$lib/components/ui/alert';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Badge } from '$lib/components/ui/badge';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import type { PlaylistPreview } from '$lib/types/api';
	import {
		Sparkles,
		ListMusic,
		Loader2,
		Coins,
		AlertTriangle,
		Clock,
		Lightbulb,
		ChevronDown,
		ChevronUp,
		Music,
		Shuffle,
		ShoppingCart,
		SlidersHorizontal,
		CheckCircle2,
		X
	} from '@lucide/svelte';

	// Per-user song cap: 10 for free-tier users, 25 once they've paid (from the credits API).
	const maxSongs = $derived(credits.maxSongs);
	const MIN_SONGS = 2;

	// ?playlist= (from /party, "let AI write questions") prefills the link; the preview then loads by itself.
	let playlistUrl = $state(page.url.searchParams.get('playlist') ?? '');
	let preview = $state<PlaylistPreview | null>(null);
	/** The trimmed URL the current preview (or preview error) belongs to. */
	let previewFor = $state('');
	let previewError = $state<string | null>(null);
	let isLoadingPreview = $state(false);
	let isGenerating = $state(false);
	// ?tema=julquiz (from a season page) themes the questions and preselects that season's style.
	const initialTheme = getSeason(page.url.searchParams.get('tema'));
	let theme = $state<Season | null>(initialTheme);
	let quizStyle = $state<QuizStyle>(initialTheme?.style ?? 'Classic');

	// Customize selection
	let customizing = $state(false);

	// Musikquiz (from a playlist) or Frågesport (AI questions from a topic). ?kind=trivia preselects it.
	let kind = $state<'Music' | 'Trivia'>(page.url.searchParams.get('kind')?.toLowerCase() === 'trivia' ? 'Trivia' : 'Music');
	let topic = $state(page.url.searchParams.get('topic') ?? '');
	const TOPIC_MIN = 2;
	const TOPIC_MAX = 200;
	const trimmedTopic = $derived(topic.trim());
	const topicValid = $derived(trimmedTopic.length >= TOPIC_MIN && trimmedTopic.length <= TOPIC_MAX);
	const TOPIC_EXAMPLES = ['sweden', 'eighties', 'harryPotter', 'christmasMovies', 'sport', 'film'] as const;
	let selectedIds = $state<Set<string>>(new Set());
	let trackSearch = $state('');

	const PLAYLIST_PATTERN = /(?:https?:\/\/(?:open|play)\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/|spotify:playlist:)?([a-zA-Z0-9]{22})/i;
	const trimmedUrl = $derived(playlistUrl.trim());
	const isValidUrl = $derived(PLAYLIST_PATTERN.test(trimmedUrl));
	// Only complain once something has been typed or pasted
	const showInvalidUrl = $derived(trimmedUrl.length > 0 && !isValidUrl);

	// Multi-playlist quiz: up to 2 extra playlists, each becomes its own round (the song budget is
	// split between them on the server). Only the first playlist is previewed/customizable.
	const MAX_PLAYLISTS = 3;
	let extraPlaylistUrls = $state<string[]>([]);
	const validExtraUrls = $derived(
		extraPlaylistUrls.map((url) => url.trim()).filter((url) => PLAYLIST_PATTERN.test(url))
	);
	const isRateLimited = $derived(!credits.canGenerate && credits.hasCredits);
	// Free-tier users get a smaller cap; show them an upsell toward the larger paid quizzes.
	const isFreeTier = $derived(credits.maxSongs < 25);

	// Free users can only make short quizzes; paying users default to medium (15 songs).
	// Until the user picks a length, follow the tier default (credits load asynchronously).
	let quizLength = $state<QuizLength>('Medium');
	let lengthChosen = $state(false);
	$effect(() => {
		if (!lengthChosen) quizLength = maxSongs >= QUIZ_LENGTH_SONGS.Medium ? 'Medium' : 'Short';
		else if (QUIZ_LENGTH_SONGS[quizLength] > maxSongs) quizLength = 'Short';
	});
	/** Songs a playlist is sampled down to, given the chosen length and the tier cap. */
	const targetSongs = $derived(Math.min(QUIZ_LENGTH_SONGS[quizLength], maxSongs));

	// The preview only counts while it matches what's in the input
	const currentPreview = $derived(preview && previewFor === trimmedUrl ? preview : null);
	const currentPreviewError = $derived(previewFor === trimmedUrl ? previewError : null);
	const tooFewSongs = $derived(currentPreview !== null && currentPreview.trackCount < MIN_SONGS);
	const willSampleRandomly = $derived(currentPreview !== null && currentPreview.trackCount > targetSongs);
	const hasFewSongs = $derived(currentPreview !== null && currentPreview.trackCount < targetSongs && !tooFewSongs);

	const songsInQuiz = $derived(
		customizing
			? selectedIds.size
			: currentPreview
			? Math.min(currentPreview.trackCount, targetSongs)
			: targetSongs
	);

	const styleKey = $derived(quizStyle === 'Festive' ? 'festive' : quizStyle === 'Nerdy' ? 'nerdy' : 'classic');
	/** One-line summary of the current choices, shown on the closed "Anpassa" disclosure. */
	const settingsSummary = $derived(
		[
			// Frågesport is always written in the hardest style
			$t(`quizStyle.${kind === 'Trivia' ? 'nerdy' : styleKey}.name`),
			kind === 'Trivia'
				? $t('mc.questionCount', { values: { count: targetSongs } })
				: customizing
				? $t('flow.create.customSongs', { values: { count: selectedIds.size } })
				: $t('quizLength.songs', { values: { count: targetSongs } }),
			...(validExtraUrls.length > 0 && !customizing
				? [$t('flow.create.extraPlaylists', { values: { count: validExtraUrls.length } })]
				: [])
		].join(' · ')
	);

	const filteredTracks = $derived.by(() => {
		if (!currentPreview) return [];
		const q = trackSearch.trim().toLowerCase();
		if (!q) return currentPreview.tracks;
		return currentPreview.tracks.filter(
			(t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
		);
	});

	const customSelectionInvalid = $derived(
		customizing && (selectedIds.size < MIN_SONGS || selectedIds.size > maxSongs)
	);

	const canSubmit = $derived(
		kind === 'Trivia'
			? topicValid && !isGenerating && credits.canGenerate
			: isValidUrl && !isGenerating && !tooFewSongs && !customSelectionInvalid && credits.canGenerate
	);
	const partyHref = $derived(isValidUrl ? `/party?playlist=${encodeURIComponent(trimmedUrl)}` : '/party');

	onMount(() => {
		credits.fetch();
		trackFunnel('create_start');
	});

	// Read the playlist as soon as a valid link is pasted, so the song count and any problem
	// (private, Spotify-owned, too short) show up before the user presses the button.
	$effect(() => {
		const url = trimmedUrl;
		if (!isValidUrl || url === previewFor) return;
		const timer = setTimeout(() => void loadPreview(url), 400);
		return () => clearTimeout(timer);
	});

	// A different playlist resets the hand-picked selection
	$effect(() => {
		if (previewFor !== trimmedUrl && customizing) {
			customizing = false;
			selectedIds = new Set();
			trackSearch = '';
		}
	});

	async function loadPreview(url: string): Promise<boolean> {
		isLoadingPreview = true;
		const result = await getPlaylistPreview(url);
		isLoadingPreview = false;
		// The input changed while loading; a newer request takes over
		if (url !== trimmedUrl) return false;

		previewFor = url;
		if (!result.success) {
			preview = null;
			previewError = translateError(result.error);
			return false;
		}
		preview = result.data;
		previewError = null;
		return true;
	}

	function toggleCustomize() {
		customizing = !customizing;
		if (customizing && currentPreview && selectedIds.size === 0) {
			// Seed selection to match the default-flow behavior: random sample up to the cap.
			// (For playlists at or under the cap the random pick is just all of them.)
			shuffleSongs();
		}
	}

	function toggleTrack(id: string) {
		const next = new Set(selectedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		selectedIds = next;
	}

	function selectAll() {
		if (!currentPreview) return;
		selectedIds = new Set(currentPreview.tracks.slice(0, maxSongs).map((t) => t.identifier));
	}

	function deselectAll() {
		selectedIds = new Set();
	}

	function shuffleSongs() {
		if (!currentPreview) return;
		const all = [...currentPreview.tracks];
		for (let i = all.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[all[i], all[j]] = [all[j], all[i]];
		}
		selectedIds = new Set(all.slice(0, Math.min(maxSongs, all.length)).map((t) => t.identifier));
	}

	async function startTrivia() {
		if (!topicValid) return;
		isGenerating = true;
		await credits.fetch();
		if (!credits.canGenerate) {
			isGenerating = false;
			toast.error(credits.hasCredits ? $t('quizCreate.credits.rateLimit') : $t('quizCreate.credits.noCredits'));
			return;
		}

		const result = await generateTriviaQuiz({ topic: trimmedTopic, length: quizLength, theme: theme?.slug });
		if (result.success) {
			trackQuizCreate(targetSongs);
			trackFunnel('trivia_create', { length: quizLength });
			toast.success($t('quizCreate.toast.started'), { description: $t('trivia.create.startedDescription') });
			credits.fetch();
			generations.kick();
			goto('/quizzes');
			return;
		}
		credits.fetch();
		toast.error($t('quizCreate.toast.generateError'), { description: translateError(result.error) });
		isGenerating = false;
	}

	async function startGeneration() {
		if (kind === 'Trivia') {
			await startTrivia();
			return;
		}
		if (!isValidUrl) {
			toast.error($t('quizCreate.generate.invalidUrl'));
			return;
		}
		isGenerating = true;

		// Make sure the playlist has been read (normally done already while typing)
		if (!currentPreview) {
			const ok = currentPreviewError ? false : await loadPreview(trimmedUrl);
			if (!ok) {
				isGenerating = false;
				toast.error($t('quizCreate.preview.error'), { description: currentPreviewError ?? undefined });
				return;
			}
		}
		if (tooFewSongs) {
			isGenerating = false;
			return;
		}

		await credits.fetch();
		if (!credits.canGenerate) {
			isGenerating = false;
			if (!credits.hasCredits) {
				toast.error($t('quizCreate.credits.noCredits'), {
					description: $t('quizCreate.credits.noCreditsDescription')
				});
			} else {
				toast.error($t('quizCreate.credits.rateLimit'), {
					description: $t('quizCreate.credits.rateLimitDescription', { values: { minutes: credits.minutesUntilNextGeneration } })
				});
			}
			return;
		}

		try {
			const source = customizing
				? { spotifyTrackIds: Array.from(selectedIds) }
				: validExtraUrls.length > 0
					? { playlistUrls: [trimmedUrl, ...validExtraUrls] }
					: { playlistUrl: trimmedUrl };
			const request = { ...source, style: quizStyle, length: quizLength, theme: theme?.slug };
			const generateResult = await generateQuiz(request);

			if (generateResult.success) {
				trackQuizCreate(songsInQuiz);
				toast.success($t('quizCreate.toast.started'), {
					description: $t('flow.create.startedDescription')
				});
				credits.fetch();
				generations.kick();
				// The quiz list shows the progress; when it's done we move on to the ready screen
				goto('/quizzes');
				return;
			}
			credits.fetch();
			toast.error($t('quizCreate.toast.generateError'), {
				description: translateError(generateResult.error)
			});
		} catch {
			toast.error($t('quizCreate.toast.error'));
		}

		isGenerating = false;
	}
</script>

<svelte:head>
	<title>{$t('quizCreate.pageTitle')}</title>
</svelte:head>

<div class="container max-w-2xl py-8 md:py-12">
	<form
		class="space-y-6"
		onsubmit={(e) => {
			e.preventDefault();
			if (canSubmit) startGeneration();
		}}
	>
		<div class="space-y-3 text-center">
			<ToggleGroup.Root
				type="single"
				variant="outline"
				class="mx-auto w-full max-w-sm"
				aria-label={$t('trivia.create.kindLabel')}
				value={kind}
				onValueChange={(v) => {
					if (v) kind = v as 'Music' | 'Trivia';
				}}
			>
				<ToggleGroup.Item value="Music" class="h-11 flex-1 gap-2 data-[state=on]:bg-primary/10 data-[state=on]:font-semibold data-[state=on]:text-primary">
					<ListMusic class="size-4" aria-hidden="true" />{$t('trivia.create.music')}
				</ToggleGroup.Item>
				<ToggleGroup.Item value="Trivia" class="h-11 flex-1 gap-2 data-[state=on]:bg-primary/10 data-[state=on]:font-semibold data-[state=on]:text-primary">
					<Lightbulb class="size-4" aria-hidden="true" />{$t('trivia.create.trivia')}
				</ToggleGroup.Item>
			</ToggleGroup.Root>
			{#if kind === 'Trivia'}
				<h1 class="text-2xl font-bold tracking-tight md:text-3xl">
					<label for="trivia-topic">{$t('trivia.create.title')}</label>
				</h1>
				<p class="text-muted-foreground">{$t('trivia.create.subtitle')}</p>
			{:else}
			<h1 class="text-2xl font-bold tracking-tight md:text-3xl">
				<label for="playlist-url">{$t('flow.create.title')}</label>
			</h1>
			<p class="text-muted-foreground">{$t('flow.create.subtitle')}</p>
			{/if}
			{#if theme}
				{@const ThemeIcon = theme.icon}
				<div class="flex flex-col items-center gap-1">
					<Badge variant="secondary" class="gap-1.5 py-1 pl-2.5 pr-1 text-sm">
						<ThemeIcon class="size-3.5 text-primary" />
						{$t('seasons.common.themeChip', { values: { name: $t(`seasons.${theme.slug}.name`) } })}
						<button
							type="button"
							class="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							aria-label={$t('seasons.common.themeRemove')}
							onclick={() => (theme = null)}
						>
							<X class="size-3.5" />
						</button>
					</Badge>
					<p class="text-xs text-muted-foreground">
						{$t('seasons.common.themeHint', { values: { feel: $t(`seasons.${theme.slug}.feel`) } })}
					</p>
				</div>
			{/if}
		</div>

		{#if kind === 'Trivia'}
			<div class="space-y-3">
				<Input
					id="trivia-topic"
					bind:value={topic}
					maxlength={TOPIC_MAX}
					autocomplete="off"
					placeholder={$t('trivia.create.placeholder')}
					class="h-14 text-base md:text-lg"
					aria-describedby="trivia-topic-hint"
				/>
				<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={$t('trivia.create.examplesLabel')}>
					{#each TOPIC_EXAMPLES as example (example)}
						<button
							type="button"
							class="rounded-full border px-3.5 py-1 max-sm:py-2 text-sm transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							onclick={() => (topic = $t(`trivia.create.examples.${example}`))}
						>
							{$t(`trivia.create.examples.${example}`)}
						</button>
					{/each}
				</div>
				<p id="trivia-topic-hint" class="text-center text-xs text-muted-foreground">{$t('trivia.create.hint')}</p>
			</div>
		{:else}
		<div class="space-y-2">
			<Input
				id="playlist-url"
				type="url"
				inputmode="url"
				autocomplete="off"
				placeholder={$t('quizCreate.playlistInput.placeholder')}
				bind:value={playlistUrl}
				aria-invalid={showInvalidUrl || !!currentPreviewError}
				aria-describedby="playlist-url-status playlist-url-hint"
				class="h-14 text-base md:text-lg"
				autofocus
			/>
			<div id="playlist-url-status" aria-live="polite" class="min-h-5 text-sm">
				{#if showInvalidUrl}
					<p class="text-destructive">{$t('quizCreate.generate.invalidUrl')}</p>
				{:else if isLoadingPreview}
					<p class="flex items-center gap-2 text-muted-foreground">
						<Loader2 class="size-4 animate-spin" />
						{$t('quizCreate.preview.loading')}
					</p>
				{:else if currentPreviewError}
					<p class="text-destructive">{$t('quizCreate.preview.error')}: {currentPreviewError}</p>
				{:else if currentPreview && !tooFewSongs}
					<p class="flex items-start gap-2 text-muted-foreground">
						<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" />
						<span>
							{#if customizing}
								{$t('flow.create.foundCustom', { values: { total: currentPreview.trackCount, count: selectedIds.size } })}
							{:else if willSampleRandomly}
								{$t('flow.create.foundSampled', { values: { total: currentPreview.trackCount, sample: targetSongs } })}
							{:else}
								{$t('flow.create.found', { values: { count: currentPreview.trackCount } })}
							{/if}
						</span>
					</p>
				{/if}
			</div>
			<p id="playlist-url-hint" class="text-xs text-muted-foreground">
				{$t('quizCreate.playlistInput.ownedHint')}
			</p>
		</div>

		{#if tooFewSongs && currentPreview}
			<Alert.Root variant="destructive">
				<AlertTriangle class="h-4 w-4" />
				<Alert.Title>{$t('quizCreate.confirm.tooFew.title')}</Alert.Title>
				<Alert.Description>
					{$t('quizCreate.confirm.tooFew.description', { values: { count: currentPreview.trackCount, min: MIN_SONGS } })}
				</Alert.Description>
			</Alert.Root>
		{:else if hasFewSongs && currentPreview && !customizing}
			<Alert.Root>
				<AlertTriangle class="h-4 w-4" />
				<Alert.Title>{$t('quizCreate.confirm.few.title')}</Alert.Title>
				<Alert.Description>
					{$t('quizCreate.confirm.few.description', { values: { count: currentPreview.trackCount } })}
				</Alert.Description>
			</Alert.Root>
		{/if}

		{#if currentPreviewError}
			<Alert.Root>
				<Lightbulb class="h-4 w-4" />
				<Alert.Title>{$t('quizCreate.playlistInput.publicTipTitle')}</Alert.Title>
				<Alert.Description>{$t('quizCreate.playlistInput.publicTipBody')}</Alert.Description>
			</Alert.Root>
		{/if}
		{/if}

		<Button type="submit" size="lg" class="h-14 w-full text-lg" disabled={!canSubmit}>
			{#if isGenerating}
				<Loader2 class="mr-2 size-5 animate-spin" />
				{$t('flow.create.submitting')}
			{:else}
				<Sparkles class="mr-2 size-5" />
				{kind === 'Trivia' ? $t('trivia.create.submit') : $t('flow.create.submit')}
			{/if}
		</Button>

		{#if kind === 'Music'}
			<p class="text-center text-sm text-muted-foreground">
				{$t('party.createHint')}
				<a class="font-medium text-primary underline-offset-4 hover:underline" href={partyHref}>{$t('party.createLink')}</a>
			</p>
		{/if}

		<div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
			<span class="flex items-center gap-1.5">
				<Coins class="size-4 shrink-0 text-primary" />
				{$t('quizCreate.credits.required')}
			</span>
			<Badge variant={credits.hasCredits ? 'secondary' : 'destructive'}>
				{$t('quizCreate.credits.available', { values: { count: credits.available } })}
			</Badge>
		</div>

		{#if !credits.hasCredits}
			<Alert.Root variant="destructive">
				<AlertTriangle class="h-4 w-4" />
				<Alert.Title>{$t('quizCreate.credits.noCredits')}</Alert.Title>
				<Alert.Description>
					<p class="mb-3">{$t('quizCreate.credits.noCreditsDescription')}</p>
					<Button href="/credits" size="sm">
						<ShoppingCart class="mr-2 h-4 w-4" />
						{$t('quizCreate.credits.buyCredits')}
					</Button>
				</Alert.Description>
			</Alert.Root>
		{:else if isRateLimited}
			<Alert.Root>
				<Clock class="h-4 w-4" />
				<Alert.Title>{$t('quizCreate.credits.rateLimit')}</Alert.Title>
				<Alert.Description>
					{$t('quizCreate.credits.rateLimitDescription', { values: { minutes: credits.minutesUntilNextGeneration } })}
				</Alert.Description>
			</Alert.Root>
		{/if}

		<!-- Everything optional lives behind one disclosure, closed by default -->
		<Accordion.Root type="single" class="rounded-xl border px-4">
			<Accordion.Item value="customize" class="border-b-0">
				<Accordion.Trigger class="items-center py-4 hover:no-underline">
					<span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
						<span class="flex items-center gap-2 text-base font-semibold">
							<SlidersHorizontal class="size-4" />
							{$t('flow.create.customize')}
						</span>
						<span class="truncate font-normal text-muted-foreground">{settingsSummary}</span>
					</span>
				</Accordion.Trigger>
				<Accordion.Content>
					<div class="space-y-6 pb-2 pt-1">
						{#if kind === 'Music'}
							<QuizStyleSelector bind:value={quizStyle} />
						{/if}

						{#if !customizing || kind === 'Trivia'}
							<QuizLengthSelector bind:value={quizLength} {maxSongs} onUserChange={() => (lengthChosen = true)} unit={kind === 'Trivia' ? 'questions' : 'songs'} />
						{/if}

						{#if isFreeTier && credits.hasCredits}
							<Alert.Root>
								<Sparkles class="h-4 w-4" />
								<Alert.Title>{$t('quizCreate.tierNote.freeTitle', { values: { count: maxSongs } })}</Alert.Title>
								<Alert.Description>
									<p class="mb-3">{$t('quizCreate.tierNote.freeBody')}</p>
									<Button href="/credits" size="sm" variant="outline">
										<ShoppingCart class="mr-2 h-4 w-4" />
										{$t('quizCreate.credits.buyCredits')}
									</Button>
								</Alert.Description>
							</Alert.Root>
						{/if}

						{#if kind === 'Music'}

						<!-- More playlists: each becomes its own round -->
						{#if !customizing}
							<div class="space-y-2">
								<p class="text-sm font-medium">{$t('flow.create.morePlaylists')}</p>
								{#each extraPlaylistUrls as _, index (index)}
									{@const invalid = extraPlaylistUrls[index].trim().length > 0 && !PLAYLIST_PATTERN.test(extraPlaylistUrls[index].trim())}
									<div class="space-y-1">
										<Label for="playlist-url-{index + 2}" class="text-xs text-muted-foreground">
											{$t('multiPlaylist.playlistLabel', { values: { number: index + 2 } })}
										</Label>
										<div class="flex gap-2">
											<Input
												id="playlist-url-{index + 2}"
												type="url"
												placeholder={$t('quizCreate.playlistInput.placeholder')}
												bind:value={extraPlaylistUrls[index]}
												aria-invalid={invalid}
											/>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												aria-label={$t('multiPlaylist.removePlaylist', { values: { number: index + 2 } })}
												onclick={() => (extraPlaylistUrls = extraPlaylistUrls.filter((_, i) => i !== index))}
											>
												×
											</Button>
										</div>
										{#if invalid}
											<p class="text-sm text-destructive">{$t('quizCreate.generate.invalidUrl')}</p>
										{/if}
									</div>
								{/each}
								{#if extraPlaylistUrls.length < MAX_PLAYLISTS - 1}
									<Button
										type="button"
										variant="outline"
										size="sm"
										onclick={() => (extraPlaylistUrls = [...extraPlaylistUrls, ''])}
									>
										+ {$t('multiPlaylist.addPlaylist')}
									</Button>
								{/if}
								<p class="text-xs text-muted-foreground">
									{$t('multiPlaylist.hint', { values: { max: MAX_PLAYLISTS } })}
								</p>
							</div>
						{/if}

						<!-- Hand-pick songs from the first playlist -->
						<div class="space-y-2">
							<p class="text-sm font-medium">{$t('flow.create.pickSongs')}</p>
							{#if !currentPreview || tooFewSongs}
								<p class="text-xs text-muted-foreground">{$t('flow.create.pickSongsNeedsPlaylist')}</p>
							{:else}
								{#if !customizing}
									<ul class="space-y-1 rounded-lg border bg-muted/30 p-3">
										{#each currentPreview.tracks.slice(0, 5) as track (track.identifier)}
											<li class="flex items-start gap-2 text-sm">
												<Music class="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
												<span class="truncate">
													<span class="font-medium">{track.title}</span>
													<span class="text-muted-foreground"> — {track.artist}</span>
												</span>
											</li>
										{/each}
										{#if currentPreview.trackCount > 5}
											<li class="pl-5 text-xs text-muted-foreground">
												{$t('quizCreate.confirm.andMore', { values: { count: currentPreview.trackCount - 5 } })}
											</li>
										{/if}
									</ul>
								{/if}
								<Button type="button" variant="outline" size="sm" onclick={toggleCustomize} aria-expanded={customizing}>
									{customizing ? $t('quizCreate.customize.hide') : $t('quizCreate.customize.show')}
									{#if customizing}
										<ChevronUp class="ml-1 h-4 w-4" />
									{:else}
										<ChevronDown class="ml-1 h-4 w-4" />
									{/if}
								</Button>
								{#if validExtraUrls.length > 0 && !customizing}
									<p class="text-xs text-muted-foreground">{$t('flow.create.pickSongsSinglePlaylist')}</p>
								{/if}

								{#if customizing}
									<div class="space-y-3 rounded-lg border p-3">
										<div class="flex flex-wrap items-center justify-between gap-2">
											<span class="text-sm font-medium">
												{$t('quizCreate.customize.selectedCount', {
													values: { selected: selectedIds.size, max: maxSongs }
												})}
											</span>
											<div class="flex flex-wrap gap-1">
												<Button type="button" variant="outline" size="sm" onclick={shuffleSongs}>
													<Shuffle class="mr-1 h-3 w-3" />
													{$t('quizCreate.customize.random')}
												</Button>
												<Button type="button" variant="outline" size="sm" onclick={selectAll}>
													{$t('quizCreate.customize.selectAll')}
												</Button>
												<Button type="button" variant="outline" size="sm" onclick={deselectAll}>
													{$t('quizCreate.customize.deselectAll')}
												</Button>
											</div>
										</div>

										<Input
											type="search"
											placeholder={$t('quizCreate.customize.searchPlaceholder')}
											bind:value={trackSearch}
										/>

										<div class="max-h-72 space-y-1 overflow-y-auto rounded-md border bg-muted/20 p-2">
											{#each filteredTracks as track (track.identifier)}
												<label class="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-muted/50">
													<Checkbox
														checked={selectedIds.has(track.identifier)}
														onCheckedChange={() => toggleTrack(track.identifier)}
													/>
													<span class="min-w-0 flex-1 truncate text-sm">
														<span class="font-medium">{track.title}</span>
														<span class="text-muted-foreground"> — {track.artist}</span>
													</span>
												</label>
											{/each}
											{#if filteredTracks.length === 0}
												<p class="py-3 text-center text-xs text-muted-foreground">
													{$t('quizCreate.customize.noResults')}
												</p>
											{/if}
										</div>

										{#if selectedIds.size > maxSongs}
											<Alert.Root variant="destructive">
												<AlertTriangle class="h-4 w-4" />
												<Alert.Description>
													{$t('quizCreate.customize.tooMany', {
														values: { selected: selectedIds.size, max: maxSongs }
													})}
												</Alert.Description>
											</Alert.Root>
										{:else if selectedIds.size < MIN_SONGS}
											<p class="text-xs text-muted-foreground">
												{$t('quizCreate.customize.minimum', { values: { min: MIN_SONGS } })}
											</p>
										{/if}
									</div>
								{/if}
							{/if}
						</div>
						{/if}
					</div>
				</Accordion.Content>
			</Accordion.Item>
		</Accordion.Root>
	</form>
</div>
