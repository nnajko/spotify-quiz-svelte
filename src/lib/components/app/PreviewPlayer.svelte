<script lang="ts">
	import { Progress } from '$lib/components/ui/progress';
	import { onDestroy } from 'svelte';
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Play, Pause, Music, ExternalLink, Volume2, VolumeX, LoaderCircle } from '@lucide/svelte';
	import { clipErrorType, reportClipFailure } from '$lib/utils/clip-report';

	interface Props {
		previewUrl?: string | null;
		spotifyTrackId?: string;
		songTitle?: string;
		songArtist?: string;
		compact?: boolean;
		hostMode?: boolean;
		hideTrackInfo?: boolean;
		/** Hide the 'Open in Spotify' link, e.g. while a question is open - it reveals title and artist. */
		hideSpotifyLink?: boolean;
		onPlay?: () => void;
	}

	let {
		previewUrl,
		spotifyTrackId,
		songTitle,
		songArtist,
		compact = false,
		hostMode = false,
		hideTrackInfo = false,
		hideSpotifyLink = false,
		onPlay
	}: Props = $props();

	let audio = $state<HTMLAudioElement | null>(null);
	let isPlaying = $state(false);
	/** Between pressing play and audio actually starting (network fetch / buffering). */
	let isBuffering = $state(false);
	let hasError = $state(false);
	let isMuted = $state(false);
	let currentTime = $state(0);
	let duration = $state(30);

	const spotifyUrl = $derived(spotifyTrackId ? `https://open.spotify.com/track/${spotifyTrackId}` : null);
	const playLabel = $derived(
		isBuffering
			? $t('ux.player.loading')
			: isPlaying
				? $t('spotify.player.pause')
				: $t('spotify.player.playSong')
	);

	function formatTime(seconds: number): string {
		const s = Math.max(0, Math.floor(seconds));
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	}

	// Pause + reset when the source URL changes (different question/song).
	$effect(() => {
		void previewUrl;
		if (audio) {
			audio.pause();
			audio.currentTime = 0;
		}
		isPlaying = false;
		isBuffering = false;
		hasError = false;
		playRequested = false;
		currentTime = 0;
		duration = 30;
	});

	// Only tell the user about a broken clip once they've tried to play it. A list of players
	// (e.g. the results review) preloads metadata, and an expired link would otherwise toast on page load.
	let playRequested = false;

	async function handleTogglePlay() {
		if (!audio || !previewUrl) return;
		if (audio.paused) {
			playRequested = true;
			isBuffering = true;
			hasError = false;
			try {
				await audio.play();
				onPlay?.();
			} catch (e) {
				isBuffering = false;
				isPlaying = false;
				// NotAllowedError = autoplay policy; the user can simply press play again.
				if (!(e instanceof DOMException && e.name === 'NotAllowedError')) handleError(e);
			}
		} else {
			audio.pause();
		}
	}

	/** `cause` is the play() rejection; for the element's error event the MediaError is read instead. */
	function handleError(cause?: unknown) {
		if (hasError) return;
		hasError = true;
		isBuffering = false;
		isPlaying = false;
		if (playRequested) toast.error($t('ux.player.error'));
		// A clip that can't load is worth knowing about even if nobody pressed play yet
		reportClipFailure(previewUrl, clipErrorType(cause instanceof Event || cause === undefined ? audio?.error : cause));
	}

	function handleVolumeToggle() {
		if (!audio) return;
		isMuted = !isMuted;
		audio.muted = isMuted;
	}

	onDestroy(() => {
		audio?.pause();
	});
</script>

{#if previewUrl}
	<!-- Hidden audio element drives playback for all layouts -->
	<audio
		bind:this={audio}
		src={previewUrl}
		preload="metadata"
		onended={() => {
			isPlaying = false;
			currentTime = duration;
		}}
		onpause={() => (isPlaying = false)}
		onplaying={() => {
			isPlaying = true;
			isBuffering = false;
		}}
		onwaiting={() => (isBuffering = true)}
		ontimeupdate={() => audio && (currentTime = audio.currentTime)}
		onloadedmetadata={() => audio && Number.isFinite(audio.duration) && (duration = audio.duration)}
		onerror={(event) => handleError(event)}
	></audio>
{/if}

{#snippet playIcon(size: string)}
	{#if isBuffering}
		<LoaderCircle class="{size} animate-spin motion-reduce:animate-none" aria-hidden="true" />
	{:else if isPlaying}
		<Pause class={size} aria-hidden="true" />
	{:else}
		<Play class={size} aria-hidden="true" />
	{/if}
{/snippet}

{#snippet progressBar()}
	<div class="flex items-center gap-2">
		<Progress
			value={Math.round(currentTime)}
			max={Math.max(1, Math.round(duration))}
			class="h-1 flex-1"
			aria-label={$t('ux.player.progress')}
		/>
		<span class="w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
			{formatTime(currentTime)}/{formatTime(duration)}
		</span>
	</div>
{/snippet}

{#if hostMode}
	<div class="flex flex-col items-center gap-2">
		<div class="flex items-center justify-center gap-3">
			<Button
				size="icon"
				class="pointer-coarse:size-11"
				onclick={handleTogglePlay}
				disabled={!previewUrl || hasError}
				aria-label={playLabel}
			>
				{@render playIcon('h-5 w-5')}
			</Button>
			{#if spotifyUrl && !hideSpotifyLink}
				<Button variant="outline" size="sm" class="pointer-coarse:h-11" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
					<ExternalLink class="mr-2 h-4 w-4" aria-hidden="true" />
					{$t('spotify.player.openInSpotify')}
				</Button>
			{/if}
			{#if !previewUrl}
				<span class="text-xs text-muted-foreground">{$t('spotify.player.noPreview')}</span>
			{/if}
		</div>
		{#if previewUrl}
			<div class="w-full max-w-xs">{@render progressBar()}</div>
		{/if}
	</div>
{:else if compact}
	<div class="space-y-2">
		<div class="flex flex-wrap items-center gap-2">
			{#if previewUrl}
				<Button
					variant={isPlaying ? 'default' : 'outline'}
					class="h-11 min-w-36"
					onclick={handleTogglePlay}
					disabled={hasError}
					aria-label={playLabel}
				>
					<span class="mr-2">{@render playIcon('h-4 w-4')}</span>
					{playLabel}
				</Button>
			{/if}
			{#if spotifyUrl && !hideSpotifyLink}
				<Button variant="ghost" size="sm" class="pointer-coarse:h-11" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
					<ExternalLink class="mr-2 h-4 w-4" aria-hidden="true" />
					{$t('spotify.player.openInSpotify')}
				</Button>
			{/if}
			{#if !previewUrl}
				<span class="text-xs text-muted-foreground">{$t('spotify.player.noPreview')}</span>
			{/if}
		</div>
		{#if previewUrl}
			{@render progressBar()}
		{/if}
	</div>
{:else}
	<Card.Root>
		<Card.Content class="p-4">
			<div class="flex items-center justify-between gap-4">
				{#if !hideTrackInfo}
					{#if songTitle && songArtist}
						<div class="min-w-0 flex-1">
							<p class="truncate font-medium">{songTitle}</p>
							<p class="truncate text-sm text-muted-foreground">{songArtist}</p>
						</div>
					{:else}
						<div class="flex-1 text-muted-foreground">
							<Music class="mr-2 inline h-4 w-4" aria-hidden="true" />
							{$t('spotify.player.noTrack')}
						</div>
					{/if}
				{/if}

				<div class="flex items-center gap-2">
					{#if previewUrl}
						<Button
							variant="ghost"
							size="icon"
							class="pointer-coarse:size-11"
							onclick={handleVolumeToggle}
							aria-label={isMuted ? $t('spotify.player.unmute') : $t('spotify.player.mute')}
						>
							{#if isMuted}
								<VolumeX class="h-4 w-4" aria-hidden="true" />
							{:else}
								<Volume2 class="h-4 w-4" aria-hidden="true" />
							{/if}
						</Button>
						<Button
							size="icon"
							class="pointer-coarse:size-11"
							onclick={handleTogglePlay}
							disabled={hasError}
							aria-label={playLabel}
						>
							{@render playIcon('h-4 w-4')}
						</Button>
					{/if}
					{#if spotifyUrl}
						<Button variant="outline" size="sm" class="pointer-coarse:h-11" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
							<ExternalLink class="mr-2 h-4 w-4" aria-hidden="true" />
							{$t('spotify.player.openInSpotify')}
						</Button>
					{/if}
				</div>
			</div>
			{#if previewUrl}
				<div class="mt-3">{@render progressBar()}</div>
			{:else}
				<p class="mt-2 text-xs text-muted-foreground">{$t('spotify.player.noPreview')}</p>
			{/if}
		</Card.Content>
	</Card.Root>
{/if}
