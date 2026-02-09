<script lang="ts">
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { trackQuizCreate } from '$lib/analytics';
	import {
		isSpotifyConnected,
		initiateSpotifyAuth,
		getUserPlaylists,
		getPlaylistTracks,
		disconnectSpotify,
		type SpotifyPlaylist,
		type SpotifyTrack
	} from '$lib/api/spotify';
	import { generateQuiz } from '$lib/api/quizzes';
	import { credits } from '$lib/stores/credits.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Alert from '$lib/components/ui/alert';
	import { Input } from '$lib/components/ui/input';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Badge } from '$lib/components/ui/badge';
	import * as Tabs from '$lib/components/ui/tabs';
	import { Separator } from '$lib/components/ui/separator';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import {
		Music,
		ListMusic,
		Sparkles,
		Check,
		ChevronRight,
		Search,
		LogOut,
		Loader2,
		Coins,
		AlertTriangle,
		Clock,
		Shuffle,
		Eye
	} from '@lucide/svelte';
	import { onMount } from 'svelte';

	// State
	let step = $state<'connect' | 'select' | 'generate'>('connect');
	let isConnected = $state(false);
	let playlists = $state<SpotifyPlaylist[]>([]);
	let selectedPlaylist = $state<SpotifyPlaylist | null>(null);
	let tracks = $state<SpotifyTrack[]>([]);
	let selectedTracks = $state<Set<string>>(new Set());
	let searchQuery = $state('');
	let isLoadingPlaylists = $state(false);
	let isLoadingTracks = $state(false);
	let isGenerating = $state(false);
	let generationProgress = $state('');
	let isRandomMode = $state(false);

	const filteredTracks = $derived(
		tracks.filter(
			(track) =>
				track.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
				track.artists.some((a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()))
		)
	);

	const selectedCount = $derived(selectedTracks.size);
	const maxSongs = 25;
	const isTooManySongs = $derived(selectedCount > maxSongs);
	const allSelected = $derived(tracks.length > 0 && selectedTracks.size === tracks.length);

	onMount(() => {
		isConnected = isSpotifyConnected();
		if (isConnected) {
			step = 'select';
			loadPlaylists();
		}
		// Fetch credits when page loads
		credits.fetch();
	});

	// Derived: can the user generate a quiz?
	const canGenerate = $derived(credits.canGenerate && selectedCount >= 3 && selectedCount <= maxSongs);
	const isRateLimited = $derived(!credits.canGenerate && credits.hasCredits);

	async function connectSpotify() {
		await initiateSpotifyAuth();
	}

	function handleDisconnect() {
		disconnectSpotify();
		isConnected = false;
		step = 'connect';
		playlists = [];
		selectedPlaylist = null;
		tracks = [];
		selectedTracks.clear();
		isRandomMode = false;
	}

	async function loadPlaylists() {
		isLoadingPlaylists = true;
		playlists = await getUserPlaylists();
		isLoadingPlaylists = false;
	}

	async function selectPlaylist(playlist: SpotifyPlaylist) {
		selectedPlaylist = playlist;
		isRandomMode = false;
		isLoadingTracks = true;
		tracks = await getPlaylistTracks(playlist.id);
		// Select all tracks by default
		selectedTracks = new Set(tracks.map((t) => t.id));
		isLoadingTracks = false;
	}

	function toggleTrack(trackId: string) {
		const newSet = new Set(selectedTracks);
		if (newSet.has(trackId)) {
			newSet.delete(trackId);
		} else {
			newSet.add(trackId);
		}
		selectedTracks = newSet;
	}

	function selectAllTracks() {
		selectedTracks = new Set(tracks.map((t) => t.id));
	}

	function deselectAllTracks() {
		selectedTracks = new Set();
	}

	function selectRandom25Tracks() {
		// Always randomize from all tracks in the playlist
		const shuffled = [...tracks];

		// Fisher-Yates shuffle for unbiased randomization
		for (let i = shuffled.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
		}

		// Select up to 25 random tracks
		const selected = shuffled.slice(0, Math.min(maxSongs, shuffled.length));
		selectedTracks = new Set(selected.map((t) => t.id));
		searchQuery = '';
		isRandomMode = true;
	}

	function revealSelection() {
		isRandomMode = false;
	}

	function switchToManual() {
		isRandomMode = false;
		selectedTracks = new Set();
	}

	async function startGeneration() {
		if (selectedCount < 3) {
			toast.error($t('quizCreate.generate.minSongsError'));
			return;
		}

		if (selectedCount > maxSongs) {
			toast.error($t('quizCreate.generate.maxSongsError'));
			return;
		}

		// Refresh credits to make sure we have the latest status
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
			// Collect Spotify track IDs for selected tracks
			const spotifyTrackIds = tracks
				.filter((t) => selectedTracks.has(t.id))
				.map((t) => t.id);

			// Single API call - backend handles song upsert, Gemini verification, and quiz generation
			const generateResult = await generateQuiz({ spotifyTrackIds });

			if (generateResult.success) {
				trackQuizCreate(selectedCount);
				toast.success($t('quizCreate.toast.started'), {
					description: $t('quizCreate.toast.startedDescription')
				});

				// Refresh credits after successful generation
				credits.fetch();

				// Redirect immediately to quizzes list where pending status is shown
				goto('/quizzes');
				return;
			} else {
				// Refresh credits in case the error was credit-related
				credits.fetch();
				toast.error($t('quizCreate.toast.generateError'), { description: translateError(generateResult.error) });
				step = 'select';
			}
		} catch (error) {
			toast.error($t('quizCreate.toast.error'));
			step = 'select';
		}

		isGenerating = false;
	}

	function goBackToPlaylists() {
		selectedPlaylist = null;
		tracks = [];
		selectedTracks.clear();
		isRandomMode = false;
	}
</script>

<svelte:head>
	<title>{$t('quizCreate.pageTitle')}</title>
</svelte:head>

<div class="container py-8 overflow-x-hidden">
	<!-- Header -->
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{$t('quizCreate.title')}</h1>
		<p class="text-muted-foreground">
			{$t('quizCreate.description')}
		</p>
	</div>

	<!-- Progress Steps -->
	<div class="mb-8">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
			<div class="flex items-center gap-2">
				<div
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full {step === 'connect' || step === 'select' || step === 'generate'
						? 'bg-primary text-primary-foreground'
						: 'bg-muted text-muted-foreground'}"
				>
					{#if step !== 'connect'}
						<Check class="h-4 w-4" />
					{:else}
						<span class="text-sm">1</span>
					{/if}
				</div>
				<span class="text-sm font-medium">{$t('quizCreate.steps.connect')}</span>
			</div>
			<ChevronRight class="hidden h-4 w-4 text-muted-foreground sm:block" />
			<div class="flex items-center gap-2">
				<div
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full {step === 'select' || step === 'generate'
						? 'bg-primary text-primary-foreground'
						: 'bg-muted text-muted-foreground'}"
				>
					{#if step === 'generate'}
						<Check class="h-4 w-4" />
					{:else}
						<span class="text-sm">2</span>
					{/if}
				</div>
				<span class="text-sm font-medium">{$t('quizCreate.steps.select')}</span>
			</div>
			<ChevronRight class="hidden h-4 w-4 text-muted-foreground sm:block" />
			<div class="flex items-center gap-2">
				<div
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full {step === 'generate'
						? 'bg-primary text-primary-foreground'
						: 'bg-muted text-muted-foreground'}"
				>
					<span class="text-sm">3</span>
				</div>
				<span class="text-sm font-medium">{$t('quizCreate.steps.generate')}</span>
			</div>
		</div>
	</div>

	<!-- Step Content -->
	{#if step === 'connect'}
		<Card.Root class="max-w-lg">
			<Card.Header>
				<Card.Title>{$t('quizCreate.connectCard.title')}</Card.Title>
				<Card.Description>
					{$t('quizCreate.connectCard.description')}
				</Card.Description>
			</Card.Header>
			<Card.Content class="flex flex-col items-center py-8">
				<div class="flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20 mb-6">
					<Music class="h-10 w-10 text-green-500" />
				</div>
				<Button onclick={connectSpotify} size="lg" class="bg-green-500 hover:bg-green-600">
					<Music class="mr-2 h-5 w-5" />
					{$t('quizCreate.connectCard.button')}
				</Button>
			</Card.Content>
		</Card.Root>
	{:else if step === 'select'}
		<div class="grid gap-6 lg:grid-cols-3">
			<!-- Playlists Panel -->
			<Card.Root class="lg:col-span-1 min-w-0 overflow-hidden">
				<Card.Header class="flex flex-row items-center justify-between px-4 sm:px-6">
					<div class="min-w-0">
						<Card.Title class="text-lg truncate">{$t('quizCreate.playlists.title')}</Card.Title>
						<Card.Description>{$t('quizCreate.playlists.description')}</Card.Description>
					</div>
					<Button variant="ghost" size="sm" onclick={handleDisconnect} title={$t('quizCreate.playlists.disconnect')}>
						<LogOut class="h-4 w-4" />
					</Button>
				</Card.Header>
				<Card.Content class="max-h-[500px] overflow-y-auto px-4 sm:px-6">
					{#if isLoadingPlaylists}
						<div class="space-y-3">
							{#each Array(5) as _}
								<div class="flex items-center gap-3">
									<Skeleton class="h-12 w-12 rounded" />
									<div class="flex-1">
										<Skeleton class="h-4 w-3/4 mb-1" />
										<Skeleton class="h-3 w-1/2" />
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<div class="space-y-2">
							{#each playlists as playlist (playlist.id)}
								<button
									class="w-full flex items-center gap-3 p-2 rounded-lg transition-colors text-left
									{selectedPlaylist?.id === playlist.id
										? 'bg-primary/10 border border-primary'
										: 'hover:bg-muted'}"
									onclick={() => selectPlaylist(playlist)}
								>
									{#if playlist.images[0]}
										<img
											src={playlist.images[0].url}
											alt={playlist.name}
											class="h-12 w-12 rounded object-cover"
										/>
									{:else}
										<div class="h-12 w-12 rounded bg-muted flex items-center justify-center">
											<ListMusic class="h-6 w-6 text-muted-foreground" />
										</div>
									{/if}
									<div class="flex-1 min-w-0">
										<p class="font-medium truncate">{playlist.name}</p>
										<p class="text-sm text-muted-foreground">
											{$t('quizCreate.playlists.tracks', { values: { count: playlist.tracks.total } })}
										</p>
									</div>
								</button>
							{/each}
						</div>
					{/if}
				</Card.Content>
			</Card.Root>

			<!-- Tracks Panel -->
			<Card.Root class="lg:col-span-2 min-w-0 overflow-hidden">
				<Card.Header class="px-4 sm:px-6">
					<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div class="min-w-0">
							<Card.Title class="text-lg truncate">
								{selectedPlaylist ? selectedPlaylist.name : $t('quizCreate.tracks.titleDefault')}
							</Card.Title>
							<Card.Description>
								{#if selectedPlaylist}
									{$t('quizCreate.tracks.selected', { values: { selected: selectedCount, total: tracks.length } })}
								{:else}
									{$t('quizCreate.tracks.selectPlaylist')}
								{/if}
							</Card.Description>
						</div>
						{#if selectedPlaylist && !isRandomMode}
							<div class="flex flex-wrap gap-2">
							<Button variant="outline" size="sm" onclick={selectRandom25Tracks}>
								<Shuffle class="mr-1 h-3 w-3" />
								{$t('quizCreate.tracks.random25')}
							</Button>
							<Button variant="outline" size="sm" onclick={allSelected ? deselectAllTracks : selectAllTracks}>
								{allSelected ? $t('quizCreate.tracks.deselectAll') : $t('quizCreate.tracks.selectAll')}
							</Button>
							</div>
						{/if}
					</div>
					{#if selectedPlaylist && !isRandomMode}
					<div class="relative mt-4">
						<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							type="search"
							placeholder={$t('quizCreate.tracks.searchPlaceholder')}
							class="pl-9"
							bind:value={searchQuery}
							aria-label={$t('common.searchTracks')}
						/>
					</div>
				{/if}
				</Card.Header>
				<Card.Content class="max-h-[400px] overflow-y-auto px-4 sm:px-6">
					{#if !selectedPlaylist}
						<div class="flex flex-col items-center justify-center py-12 text-center">
							<ListMusic class="h-12 w-12 text-muted-foreground mb-4" />
							<p class="text-muted-foreground">
								{$t('quizCreate.tracks.emptyState')}
							</p>
						</div>
					{:else if isLoadingTracks}
						<div class="space-y-3">
							{#each Array(10) as _}
								<div class="flex items-center gap-3">
									<Skeleton class="h-4 w-4" />
									<Skeleton class="h-10 w-10 rounded" />
									<div class="flex-1">
										<Skeleton class="h-4 w-3/4 mb-1" />
										<Skeleton class="h-3 w-1/2" />
									</div>
								</div>
							{/each}
						</div>
					{:else if isRandomMode}
						<div class="flex flex-col items-center justify-center py-12 text-center">
							<div class="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 mb-6">
								<Shuffle class="h-10 w-10 text-primary" />
							</div>
							<h3 class="text-lg font-semibold mb-1">
								{$t('quizCreate.tracks.randomMode.title', { values: { count: selectedCount } })}
							</h3>
							<p class="text-sm text-muted-foreground mb-6 max-w-xs">
								{$t('quizCreate.tracks.randomMode.description')}
							</p>
							<div class="flex flex-wrap justify-center gap-2">
								<Button variant="outline" size="sm" onclick={selectRandom25Tracks}>
									<Shuffle class="mr-1 h-3 w-3" />
									{$t('quizCreate.tracks.randomMode.reRandomize')}
								</Button>
								<Button variant="outline" size="sm" onclick={revealSelection}>
									<Eye class="mr-1 h-3 w-3" />
									{$t('quizCreate.tracks.randomMode.reveal')}
								</Button>
								<Button variant="ghost" size="sm" onclick={switchToManual}>
									<ListMusic class="mr-1 h-3 w-3" />
									{$t('quizCreate.tracks.randomMode.pickManually')}
								</Button>
							</div>
						</div>
					{:else}
						<div class="space-y-1">
							{#each filteredTracks as track (track.id)}
							<button
								role="checkbox"
								aria-checked={selectedTracks.has(track.id)}
								class="w-full flex items-center gap-3 p-2 rounded-lg transition-colors text-left
								{selectedTracks.has(track.id) ? 'bg-primary/10' : 'hover:bg-muted'}"
								onclick={() => toggleTrack(track.id)}
							>
									<div
										class="flex h-5 w-5 items-center justify-center rounded border
										{selectedTracks.has(track.id)
											? 'bg-primary border-primary'
											: 'border-muted-foreground/30'}"
									>
										{#if selectedTracks.has(track.id)}
											<Check class="h-3 w-3 text-primary-foreground" />
										{/if}
									</div>
									{#if track.album.images[0]}
										<img
											src={track.album.images[0].url}
											alt={track.album.name}
											class="h-10 w-10 rounded object-cover"
										/>
									{:else}
										<div class="h-10 w-10 rounded bg-muted flex items-center justify-center">
											<Music class="h-4 w-4 text-muted-foreground" />
										</div>
									{/if}
									<div class="flex-1 min-w-0">
										<p class="font-medium truncate">{track.name}</p>
										<p class="text-sm text-muted-foreground truncate">
											{track.artists.map((a) => a.name).join(', ')}
										</p>
									</div>
								</button>
							{/each}
						</div>
					{/if}
				</Card.Content>
				{#if selectedPlaylist && tracks.length > 0}
					<Card.Footer class="flex-col gap-4 border-t pt-4 px-4 sm:px-6">
						<!-- Credit Status -->
						<div class="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-3 sm:px-4">
							<div class="flex items-center gap-2">
								<Coins class="h-4 w-4 shrink-0 text-amber-500" />
								<span class="text-sm">
									{$t('quizCreate.credits.required')}
								</span>
							</div>
							<Badge variant={credits.hasCredits ? 'default' : 'destructive'}>
								{$t('quizCreate.credits.available', { values: { count: credits.available } })}
							</Badge>
						</div>

						{#if isTooManySongs}
							<Alert.Root variant="destructive" class="w-full">
								<AlertTriangle class="h-4 w-4" />
								<Alert.Title>{$t('quizCreate.generate.maxSongsError')}</Alert.Title>
								<Alert.Description>
									{$t('quizCreate.generate.maxSongsWarning', { values: { count: selectedCount } })}
								</Alert.Description>
							</Alert.Root>
						{:else if !credits.hasCredits}
							<Alert.Root variant="destructive" class="w-full">
								<AlertTriangle class="h-4 w-4" />
								<Alert.Title>{$t('quizCreate.credits.noCredits')}</Alert.Title>
								<Alert.Description>
									{$t('quizCreate.credits.noCreditsDescription')}
								</Alert.Description>
							</Alert.Root>
						{:else if isRateLimited}
							<Alert.Root class="w-full">
								<Clock class="h-4 w-4" />
								<Alert.Title>{$t('quizCreate.credits.rateLimit')}</Alert.Title>
								<Alert.Description>
									{$t('quizCreate.credits.rateLimitDescription', { values: { minutes: credits.minutesUntilNextGeneration } })}
								</Alert.Description>
							</Alert.Root>
						{/if}

						<Button
							class="w-full sm:ml-auto sm:w-auto"
							onclick={startGeneration}
							disabled={!canGenerate}
						>
							<Sparkles class="mr-2 h-4 w-4" />
							{$t('quizCreate.generate.button', { values: { count: selectedCount } })}
						</Button>
					</Card.Footer>
				{/if}
			</Card.Root>
		</div>
	{:else if step === 'generate'}
		<Card.Root class="max-w-lg mx-auto">
			<Card.Content class="flex flex-col items-center py-12">
				<div class="flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 mb-6">
					{#if isGenerating}
						<Loader2 class="h-10 w-10 text-primary animate-spin" />
					{:else}
						<Sparkles class="h-10 w-10 text-primary" />
					{/if}
				</div>
				<h2 class="text-xl font-semibold mb-2">
					{isGenerating ? $t('quizCreate.generate.loadingTitle') : $t('quizCreate.generate.doneTitle')}
				</h2>
				<p class="text-muted-foreground text-center max-w-sm">
					{generationProgress}
				</p>
				{#if !isGenerating}
					<Button class="mt-6" href="/quizzes">
						{$t('quizCreate.generate.goToQuizzes')}
					</Button>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
