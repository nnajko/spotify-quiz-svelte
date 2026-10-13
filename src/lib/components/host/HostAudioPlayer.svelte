<script lang="ts">
	import { onDestroy } from 'svelte';
	import { t } from '$lib/i18n';
	import { Play, Pause, VolumeX } from '@lucide/svelte';

	interface Props {
		previewUrl?: string | null;
		/** Notified when playback starts or stops (used to mirror the state on a remote control). */
		onPlayingChange?: (playing: boolean) => void;
	}

	let { previewUrl, onPlayingChange }: Props = $props();

	let audio = $state<HTMLAudioElement | null>(null);
	let isPlaying = $state(false);
	let isLoading = $state(false);
	let progress = $state(0); // 0..1

	const RADIUS = 52;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

	// Reset when the song changes (next/previous question)
	$effect(() => {
		void previewUrl;
		if (audio) {
			audio.pause();
			audio.currentTime = 0;
		}
		isPlaying = false;
		isLoading = false;
		progress = 0;
	});

	$effect(() => {
		onPlayingChange?.(isPlaying);
	});

	/** Toggles playback. Exposed so the host page can bind it to the Space key. */
	export async function toggle() {
		if (!audio || !previewUrl) return;
		if (audio.paused) {
			isLoading = true;
			try {
				await audio.play();
			} catch {
				isPlaying = false;
			} finally {
				isLoading = false;
			}
		} else {
			audio.pause();
		}
	}

	export function pause() {
		audio?.pause();
	}

	function handleTimeUpdate() {
		if (audio && audio.duration > 0) {
			progress = audio.currentTime / audio.duration;
		}
	}

	onDestroy(() => {
		audio?.pause();
	});
</script>

{#if previewUrl}
	<audio
		bind:this={audio}
		src={previewUrl}
		preload="metadata"
		onplay={() => (isPlaying = true)}
		onpause={() => (isPlaying = false)}
		onended={() => {
			isPlaying = false;
			progress = 1;
		}}
		ontimeupdate={handleTimeUpdate}
	></audio>

	<button
		type="button"
		onclick={toggle}
		class="group relative flex size-28 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/60 motion-reduce:transition-none motion-reduce:hover:scale-100 md:size-32"
		aria-label={isPlaying ? $t('live.host.pause') : $t('live.host.play')}
		aria-pressed={isPlaying}
	>
		<svg class="absolute inset-0 size-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
			<circle cx="60" cy="60" r={RADIUS} fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-width="6" />
			<circle
				cx="60"
				cy="60"
				r={RADIUS}
				fill="none"
				stroke="currentColor"
				stroke-width="6"
				stroke-linecap="round"
				stroke-dasharray={CIRCUMFERENCE}
				stroke-dashoffset={CIRCUMFERENCE * (1 - progress)}
				class="transition-[stroke-dashoffset] duration-200 motion-reduce:transition-none"
			/>
		</svg>
		{#if isLoading}
			<span class="size-10 animate-spin rounded-full border-4 border-current border-t-transparent motion-reduce:animate-none"></span>
		{:else if isPlaying}
			<Pause class="size-12" />
		{:else}
			<Play class="ml-1.5 size-12" />
		{/if}
	</button>
{:else}
	<div class="flex items-center gap-2 text-muted-foreground">
		<VolumeX class="size-5" />
		<span>{$t('live.host.noPreview')}</span>
	</div>
{/if}
