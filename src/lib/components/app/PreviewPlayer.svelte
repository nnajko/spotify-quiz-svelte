<script lang="ts">
	import { onDestroy } from 'svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Play, Pause, Music, ExternalLink, Volume2, VolumeX } from '@lucide/svelte';

	interface Props {
		previewUrl?: string | null;
		spotifyTrackId?: string;
		songTitle?: string;
		songArtist?: string;
		compact?: boolean;
		hostMode?: boolean;
		hideTrackInfo?: boolean;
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
		onPlay
	}: Props = $props();

	let audio = $state<HTMLAudioElement | null>(null);
	let isPlaying = $state(false);
	let isMuted = $state(false);

	const spotifyUrl = $derived(spotifyTrackId ? `https://open.spotify.com/track/${spotifyTrackId}` : null);

	// Pause + reset when the source URL changes (different question/song).
	$effect(() => {
		void previewUrl;
		if (audio) {
			audio.pause();
			audio.currentTime = 0;
			isPlaying = false;
		}
	});

	async function handleTogglePlay() {
		if (!audio || !previewUrl) return;
		if (audio.paused) {
			try {
				await audio.play();
				isPlaying = true;
				onPlay?.();
			} catch {
				isPlaying = false;
			}
		} else {
			audio.pause();
			isPlaying = false;
		}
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
		preload="none"
		onended={() => (isPlaying = false)}
		onpause={() => (isPlaying = false)}
		onplay={() => (isPlaying = true)}
	></audio>
{/if}

{#if hostMode}
	<div class="flex items-center justify-center gap-3">
		<Button
			size="icon"
			onclick={handleTogglePlay}
			disabled={!previewUrl}
			aria-label={isPlaying ? $t('spotify.player.pause') : $t('spotify.player.playSong')}
		>
			{#if isPlaying}
				<Pause class="h-5 w-5" />
			{:else}
				<Play class="h-5 w-5" />
			{/if}
		</Button>
		{#if spotifyUrl}
			<Button variant="outline" size="sm" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
				<ExternalLink class="mr-2 h-4 w-4" />
				{$t('spotify.player.openInSpotify')}
			</Button>
		{/if}
		{#if !previewUrl}
			<span class="text-xs text-muted-foreground">{$t('spotify.player.noPreview')}</span>
		{/if}
	</div>
{:else if compact}
	<div class="flex items-center gap-2">
		{#if previewUrl}
			<Button variant={isPlaying ? 'default' : 'outline'} size="sm" onclick={handleTogglePlay}>
				{#if isPlaying}
					<Pause class="mr-2 h-4 w-4" />
					{$t('spotify.player.pause')}
				{:else}
					<Play class="mr-2 h-4 w-4" />
					{$t('spotify.player.playSong')}
				{/if}
			</Button>
		{/if}
		{#if spotifyUrl}
			<Button variant="ghost" size="sm" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
				<ExternalLink class="mr-2 h-4 w-4" />
				{$t('spotify.player.openInSpotify')}
			</Button>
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
							<Music class="mr-2 inline h-4 w-4" />
							{$t('spotify.player.noTrack')}
						</div>
					{/if}
				{/if}

				<div class="flex items-center gap-2">
					{#if previewUrl}
						<Button
							variant="ghost"
							size="icon"
							onclick={handleVolumeToggle}
							title={isMuted ? $t('spotify.player.unmute') : $t('spotify.player.mute')}
						>
							{#if isMuted}
								<VolumeX class="h-4 w-4" />
							{:else}
								<Volume2 class="h-4 w-4" />
							{/if}
						</Button>
						<Button
							size="icon"
							onclick={handleTogglePlay}
							aria-label={isPlaying ? $t('spotify.player.pause') : $t('spotify.player.playSong')}
						>
							{#if isPlaying}
								<Pause class="h-4 w-4" />
							{:else}
								<Play class="h-4 w-4" />
							{/if}
						</Button>
					{/if}
					{#if spotifyUrl}
						<Button variant="outline" size="sm" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
							<ExternalLink class="mr-2 h-4 w-4" />
							{$t('spotify.player.openInSpotify')}
						</Button>
					{/if}
				</div>
			</div>
			{#if !previewUrl}
				<p class="mt-2 text-xs text-muted-foreground">{$t('spotify.player.noPreview')}</p>
			{/if}
		</Card.Content>
	</Card.Root>
{/if}
