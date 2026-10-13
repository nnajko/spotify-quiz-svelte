<script lang="ts">
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { trackQuizCreate } from '$lib/analytics';
	import { generateQuiz } from '$lib/api/quizzes';
	import QuizStyleSelector from '$lib/components/app/QuizStyleSelector.svelte';
	import QuizLengthSelector from '$lib/components/app/QuizLengthSelector.svelte';
	import { QUIZ_LENGTH_SONGS, type QuizLength } from '$lib/utils/quiz-duration';
	import type { QuizStyle } from '$lib/types/api';
	import { getPlaylistPreview } from '$lib/api/playlists';
	import { credits } from '$lib/stores/credits.svelte';
	import { generations } from '$lib/stores/generations.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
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
		ChevronLeft,
		ChevronDown,
		ChevronUp,
		Music,
		Shuffle,
		ShoppingCart
	} from '@lucide/svelte';

	// Per-user song cap: 10 for free-tier users, 25 once they've paid (from the credits API).
	const maxSongs = $derived(credits.maxSongs);
	const MIN_SONGS = 2;

	let playlistUrl = $state('');
	let preview = $state<PlaylistPreview | null>(null);
	let isLoadingPreview = $state(false);
	let isGenerating = $state(false);
	let step = $state<'input' | 'confirm' | 'generate'>('input');
	let quizStyle = $state<QuizStyle>('Classic');
	let generationProgress = $state('');

	// Customize selection
	let customizing = $state(false);
	let selectedIds = $state<Set<string>>(new Set());
	let trackSearch = $state('');

	const PLAYLIST_PATTERN = /(?:https?:\/\/(?:open|play)\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/|spotify:playlist:)?([a-zA-Z0-9]{22})/i;
	const isValidUrl = $derived(PLAYLIST_PATTERN.test(playlistUrl.trim()));
	// Only complain once something has been typed or pasted
	const showInvalidUrl = $derived(playlistUrl.trim().length > 0 && !isValidUrl);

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

	const tooFewSongs = $derived(preview !== null && preview.trackCount < MIN_SONGS);
	const willSampleRandomly = $derived(preview !== null && preview.trackCount > targetSongs);
	const hasFewSongs = $derived(preview !== null && preview.trackCount < targetSongs && !tooFewSongs);

	const songsInQuiz = $derived(
		customizing
			? selectedIds.size
			: preview
			? Math.min(preview.trackCount, targetSongs)
			: 0
	);

	const filteredTracks = $derived(() => {
		if (!preview) return [];
		const q = trackSearch.trim().toLowerCase();
		if (!q) return preview.tracks;
		return preview.tracks.filter(
			(t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
		);
	});

	const customSelectionInvalid = $derived(
		customizing && (selectedIds.size < MIN_SONGS || selectedIds.size > maxSongs)
	);

	onMount(() => {
		credits.fetch();
	});

	async function loadPreview() {
		if (!isValidUrl) {
			toast.error($t('quizCreate.generate.invalidUrl'));
			return;
		}

		isLoadingPreview = true;
		const result = await getPlaylistPreview(playlistUrl.trim());
		isLoadingPreview = false;

		if (!result.success) {
			toast.error($t('quizCreate.preview.error'), {
				description: translateError(result.error)
			});
			return;
		}

		preview = result.data;
		step = 'confirm';
	}

	function backToInput() {
		preview = null;
		step = 'input';
		customizing = false;
		selectedIds = new Set();
		trackSearch = '';
	}

	function toggleCustomize() {
		customizing = !customizing;
		if (customizing && preview && selectedIds.size === 0) {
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
		if (!preview) return;
		selectedIds = new Set(preview.tracks.slice(0, maxSongs).map((t) => t.identifier));
	}

	function deselectAll() {
		selectedIds = new Set();
	}

	function shuffleSongs() {
		if (!preview) return;
		const all = [...preview.tracks];
		for (let i = all.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[all[i], all[j]] = [all[j], all[i]];
		}
		selectedIds = new Set(all.slice(0, Math.min(maxSongs, all.length)).map((t) => t.identifier));
	}

	async function startGeneration() {
		await credits.fetch();
		if (!credits.canGenerate) {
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

		step = 'generate';
		isGenerating = true;
		generationProgress = $t('quizCreate.progress.generating');

		try {
			const source = customizing
				? { spotifyTrackIds: Array.from(selectedIds) }
				: validExtraUrls.length > 0
					? { playlistUrls: [playlistUrl.trim(), ...validExtraUrls] }
					: { playlistUrl: playlistUrl.trim() };
			const request = { ...source, style: quizStyle, length: quizLength };
			const generateResult = await generateQuiz(request);

			if (generateResult.success) {
				trackQuizCreate(songsInQuiz);
				toast.success($t('quizCreate.toast.started'), {
					description: $t('quizCreate.toast.startedDescription')
				});
				credits.fetch();
				generations.kick();
				goto('/quizzes');
				return;
			} else {
				credits.fetch();
				toast.error($t('quizCreate.toast.generateError'), {
					description: translateError(generateResult.error)
				});
				step = 'confirm';
			}
		} catch {
			toast.error($t('quizCreate.toast.error'));
			step = 'confirm';
		}

		isGenerating = false;
	}
</script>

<svelte:head>
	<title>{$t('quizCreate.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{$t('quizCreate.title')}</h1>
		<p class="text-muted-foreground">{$t('quizCreate.description')}</p>
	</div>

	{#if step === 'input'}
		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('quizCreate.playlistInput.title')}</Card.Title>
				<Card.Description>{$t('quizCreate.playlistInput.description')}</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-4">
				<div class="flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20">
					<ListMusic class="h-10 w-10 text-green-500" />
				</div>

				<form
					id="playlist-form"
					class="space-y-2"
					onsubmit={(e) => {
						e.preventDefault();
						if (isValidUrl && !isLoadingPreview) loadPreview();
					}}
				>
					<Label for="playlist-url">{$t('quizCreate.playlistInput.label')}</Label>
					<Input
						id="playlist-url"
						type="url"
						placeholder={$t('quizCreate.playlistInput.placeholder')}
						bind:value={playlistUrl}
						aria-invalid={showInvalidUrl}
						aria-describedby={showInvalidUrl ? 'playlist-url-error playlist-url-hint' : 'playlist-url-hint'}
						autofocus
					/>
					{#if showInvalidUrl}
						<p id="playlist-url-error" class="text-sm text-destructive">
							{$t('quizCreate.generate.invalidUrl')}
						</p>
					{/if}
					<p id="playlist-url-hint" class="text-xs text-muted-foreground">
						{$t('quizCreate.playlistInput.hint', { values: { count: maxSongs } })}
						{$t('quizCreate.playlistInput.ownedHint')}
					</p>

					{#each extraPlaylistUrls as _, index (index)}
						{@const invalid = extraPlaylistUrls[index].trim().length > 0 && !PLAYLIST_PATTERN.test(extraPlaylistUrls[index].trim())}
						<div class="space-y-1 pt-2">
							<Label for="playlist-url-{index + 2}">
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
							variant="link"
							class="h-auto px-0 text-sm"
							onclick={() => (extraPlaylistUrls = [...extraPlaylistUrls, ''])}
						>
							+ {$t('multiPlaylist.addPlaylist')}
						</Button>
					{/if}
					{#if extraPlaylistUrls.length > 0}
						<p class="text-xs text-muted-foreground">
							{$t('multiPlaylist.hint', { values: { max: MAX_PLAYLISTS } })}
						</p>
					{/if}
				</form>

				<Alert.Root>
					<Lightbulb class="h-4 w-4" />
					<Alert.Title>{$t('quizCreate.playlistInput.publicTipTitle')}</Alert.Title>
					<Alert.Description>
						{$t('quizCreate.playlistInput.publicTipBody')}
					</Alert.Description>
				</Alert.Root>

				<div class="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3">
					<div class="flex items-center gap-2">
						<Coins class="h-4 w-4 shrink-0 text-amber-500" />
						<span class="text-sm">{$t('quizCreate.credits.required')}</span>
					</div>
					<Badge variant={credits.hasCredits ? 'default' : 'destructive'}>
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
			</Card.Content>
			<Card.Footer class="justify-end">
				<Button type="submit" form="playlist-form" disabled={!isValidUrl || isLoadingPreview}>
					{#if isLoadingPreview}
						<Loader2 class="mr-2 h-4 w-4 animate-spin" />
						{$t('quizCreate.preview.loading')}
					{:else}
						{$t('quizCreate.preview.continue')}
					{/if}
				</Button>
			</Card.Footer>
		</Card.Root>
	{:else if step === 'confirm' && preview}
		<Card.Root>
			<Card.Header>
				<Card.Title>{$t('quizCreate.confirm.title')}</Card.Title>
				<Card.Description>
					{$t('quizCreate.confirm.description', { values: { count: preview.trackCount } })}
				</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-4">
				{#if tooFewSongs}
					<Alert.Root variant="destructive">
						<AlertTriangle class="h-4 w-4" />
						<Alert.Title>{$t('quizCreate.confirm.tooFew.title')}</Alert.Title>
						<Alert.Description>
							{$t('quizCreate.confirm.tooFew.description', { values: { count: preview.trackCount, min: MIN_SONGS } })}
						</Alert.Description>
					</Alert.Root>
				{:else if hasFewSongs}
					<Alert.Root>
						<AlertTriangle class="h-4 w-4" />
						<Alert.Title>{$t('quizCreate.confirm.few.title')}</Alert.Title>
						<Alert.Description>
							{$t('quizCreate.confirm.few.description', { values: { count: preview.trackCount } })}
						</Alert.Description>
					</Alert.Root>
				{:else if willSampleRandomly}
					<Alert.Root>
						<Lightbulb class="h-4 w-4" />
						<Alert.Title>{$t('quizCreate.confirm.sampling.title', { values: { sample: targetSongs } })}</Alert.Title>
						<Alert.Description>
							{$t('quizCreate.confirm.sampling.description', { values: { total: preview.trackCount, sample: targetSongs } })}
						</Alert.Description>
					</Alert.Root>
				{/if}

				{#if preview.tracks.length > 0 && !customizing}
					<ul class="space-y-1 rounded-lg border bg-muted/30 p-3">
						{#each preview.tracks.slice(0, 5) as track}
							<li class="flex items-start gap-2 text-sm">
								<Music class="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
								<span class="truncate">
									<span class="font-medium">{track.title}</span>
									<span class="text-muted-foreground"> — {track.artist}</span>
								</span>
							</li>
						{/each}
						{#if preview.trackCount > 5}
							<li class="pl-5 text-xs text-muted-foreground">
								{$t('quizCreate.confirm.andMore', {
									values: { count: preview.trackCount - 5 }
								})}
							</li>
						{/if}
					</ul>
				{/if}

				<!-- Customize selection (collapsed by default) -->
				{#if !tooFewSongs}
					<div class="space-y-2">
						<button
							type="button"
							onclick={toggleCustomize}
							aria-expanded={customizing}
							class="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
						>
							{customizing ? $t('quizCreate.customize.hide') : $t('quizCreate.customize.show')}
							{#if customizing}
								<ChevronUp class="h-4 w-4" />
							{:else}
								<ChevronDown class="h-4 w-4" />
							{/if}
						</button>

						{#if customizing}
							<div class="space-y-3 rounded-lg border p-3">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<span class="text-sm font-medium">
										{$t('quizCreate.customize.selectedCount', {
											values: { selected: selectedIds.size, max: maxSongs }
										})}
									</span>
									<div class="flex flex-wrap gap-1">
										<Button variant="outline" size="sm" onclick={shuffleSongs}>
											<Shuffle class="mr-1 h-3 w-3" />
											{$t('quizCreate.customize.random')}
										</Button>
										<Button variant="outline" size="sm" onclick={selectAll}>
											{$t('quizCreate.customize.selectAll')}
										</Button>
										<Button variant="outline" size="sm" onclick={deselectAll}>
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
									{#each filteredTracks() as track (track.identifier)}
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
									{#if filteredTracks().length === 0}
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
					</div>
				{/if}

				{#if !tooFewSongs}
					<QuizStyleSelector bind:value={quizStyle} />
					{#if !customizing}
						<QuizLengthSelector bind:value={quizLength} {maxSongs} onUserChange={() => (lengthChosen = true)} />
					{/if}
				{/if}

				<div class="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3">
					<div class="flex items-center gap-2">
						<Coins class="h-4 w-4 shrink-0 text-amber-500" />
						<span class="text-sm">{$t('quizCreate.credits.required')}</span>
					</div>
					<Badge variant={credits.hasCredits ? 'default' : 'destructive'}>
						{$t('quizCreate.credits.available', { values: { count: credits.available } })}
					</Badge>
				</div>
			</Card.Content>
			<Card.Footer class="flex justify-between">
				<Button variant="ghost" onclick={backToInput}>
					<ChevronLeft class="mr-2 h-4 w-4" />
					{$t('quizCreate.confirm.back')}
				</Button>
				<Button
					onclick={startGeneration}
					disabled={tooFewSongs || !credits.canGenerate || customSelectionInvalid}
				>
					<Sparkles class="mr-2 h-4 w-4" />
					{$t('quizCreate.confirm.generate', { values: { count: songsInQuiz } })}
				</Button>
			</Card.Footer>
		</Card.Root>
	{:else}
		<Card.Root class="mx-auto max-w-lg">
			<Card.Content class="flex flex-col items-center py-12">
				<div class="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/20">
					{#if isGenerating}
						<Loader2 class="h-10 w-10 animate-spin text-primary" />
					{:else}
						<Sparkles class="h-10 w-10 text-primary" />
					{/if}
				</div>
				<h2 class="mb-2 text-xl font-semibold">
					{isGenerating ? $t('quizCreate.generate.loadingTitle') : $t('quizCreate.generate.doneTitle')}
				</h2>
				<p class="max-w-sm text-center text-muted-foreground">{generationProgress}</p>
				{#if !isGenerating}
					<Button class="mt-6" href="/quizzes">{$t('quizCreate.generate.goToQuizzes')}</Button>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
