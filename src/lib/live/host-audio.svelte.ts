import { clipErrorType, reportClipFailure } from '$lib/utils/clip-report';

/**
 * One shared audio element for the host screen and the TV.
 *
 * Browsers (Safari/iOS in particular) only let a page start audio from a user gesture. A single
 * element that has played once inside a click keeps that permission, so the host screen "unlocks"
 * it on every Start/Nästa press and afterwards only swaps `src` for each song – the element is never
 * replaced or emptied. That lets a song start automatically when the server opens a question, and
 * lets the phone remote play/pause.
 *
 * Playback can still fail: a slow or broken clip, a link that expired, or an autoplay refusal. Each
 * case ends in a visible state (`blocked` shows a "tap to play" button, `failed` a small note) instead
 * of silence, and a song that should be playing but isn't gets one automatic retry.
 *
 * Debugging on a real TV: `localStorage.setItem('quizlas_debug_audio', '1')` logs every step.
 */

// 0.1 s of 8 kHz 8-bit mono silence, built once: playing it inside a click unlocks the element.
function silentWavUrl(): string {
	const samples = 800;
	const buffer = new ArrayBuffer(44 + samples);
	const view = new DataView(buffer);
	const write = (offset: number, text: string) => {
		for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
	};
	write(0, 'RIFF');
	view.setUint32(4, 36 + samples, true);
	write(8, 'WAVE');
	write(12, 'fmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true); // PCM
	view.setUint16(22, 1, true); // mono
	view.setUint32(24, 8000, true);
	view.setUint32(28, 8000, true);
	view.setUint16(32, 1, true);
	view.setUint16(34, 8, true);
	write(36, 'data');
	view.setUint32(40, samples, true);
	for (let i = 0; i < samples; i++) view.setUint8(44 + i, 128); // 8-bit silence
	return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

function debugEnabled(): boolean {
	try {
		return typeof localStorage !== 'undefined' && localStorage.getItem('quizlas_debug_audio') === '1';
	} catch {
		return false;
	}
}

function log(...args: unknown[]) {
	if (debugEnabled()) console.info('[audio]', ...args);
}

/** If a song should be playing but hasn't started after this long, try once more. */
const RETRY_AFTER_MS = 2000;

/** Seeking only pays off when the clip is noticeably behind the server's clock. */
const SEEK_THRESHOLD_SECONDS = 0.75;

export interface PlayOptions {
	/**
	 * Where the song should be right now, in seconds (time since the question opened on the
	 * server). Read when the clip is ready, so a slow load still ends together with the countdown.
	 */
	position?: () => number | null;
}

const VOLUME_KEY = 'quizlas_volume';
/** The last seconds of a clip fade out instead of cutting off. */
const FADE_END_SECONDS = 1.5;
/** Stopping (reveal, standings) fades out over this long instead of cutting off. */
const FADE_STOP_MS = 400;

function readVolume(): number {
	try {
		const value = Number(localStorage.getItem(VOLUME_KEY));
		return Number.isFinite(value) && localStorage.getItem(VOLUME_KEY) !== null ? Math.min(1, Math.max(0, value)) : 1;
	} catch {
		return 1;
	}
}

class HostAudio {
	/** The host's volume, 0..1 (remembered on this device). iOS ignores it: the device buttons decide there. */
	volume = $state(typeof window === 'undefined' ? 1 : readVolume());
	playing = $state(false);
	loading = $state(false);
	/** 0..1 through the current clip */
	progress = $state(0);
	/** The browser refused to start playback without a tap; the screen shows a button. */
	blocked = $state(false);
	/** The clip couldn't be loaded or decoded (broken or expired link); the screen shows a note. */
	failed = $state(false);
	/** The song currently loaded (null after stop). */
	url = $state<string | null>(null);

	#audio: HTMLAudioElement | null = null;
	#silence: string | null = null;
	/** True once a play() call has actually resolved: the element may now play without a gesture. */
	#unlocked = false;
	/** Bumped on every play/stop request so late results of an older request are ignored. */
	#request = 0;
	/** The current request wants the song to be playing. */
	#wantPlaying = false;
	#position: (() => number | null) | null = null;
	#retryTimer: ReturnType<typeof setTimeout> | null = null;
	#prefetched: HTMLAudioElement | null = null;
	/** 0..1 multiplier for fades; the element's volume is volume × fade. */
	#fade = 1;
	#fadeFrame: number | null = null;

	#element(): HTMLAudioElement | null {
		if (typeof window === 'undefined') return null;
		if (this.#audio) return this.#audio;
		const audio = new Audio();
		audio.preload = 'auto';
		audio.volume = this.volume;
		audio.addEventListener('play', () => {
			this.playing = true;
			this.#startFadeLoop();
		});
		audio.addEventListener('playing', () => {
			this.loading = false;
			log('playing', audio.currentSrc);
			// A seek before the clip was seekable may have been ignored: check again now it plays
			this.#seekToPosition();
		});
		audio.addEventListener('canplay', () => this.#seekToPosition());
		audio.addEventListener('pause', () => {
			this.playing = false;
			this.#stopFadeLoop();
		});
		audio.addEventListener('ended', () => {
			this.playing = false;
			this.progress = 1;
		});
		audio.addEventListener('waiting', () => log('waiting (buffering)'));
		audio.addEventListener('timeupdate', () => {
			if (audio.duration > 0 && !this.#isSilence(audio.src)) this.progress = audio.currentTime / audio.duration;
		});
		audio.addEventListener('loadedmetadata', () => this.#seekToPosition());
		audio.addEventListener('error', () => {
			// Only the song we asked for counts – not the silence used for unlocking
			if (!this.url || this.#isSilence(audio.src)) return;
			log('media error', audio.error?.code, audio.error?.message, this.url);
			this.#fail();
		});
		this.#audio = audio;
		return audio;
	}

	/** Sets the host's volume (0..1), remembers it and applies it right away. */
	setVolume(value: number) {
		const volume = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));
		this.volume = volume;
		try {
			localStorage.setItem(VOLUME_KEY, String(volume));
		} catch {
			// Not essential
		}
		this.#applyVolume();
	}

	#applyVolume() {
		if (this.#audio) this.#audio.volume = Math.min(1, Math.max(0, this.volume * this.#fade));
	}

	/** While a clip plays, its last seconds fade out so it doesn't cut off abruptly. */
	#startFadeLoop() {
		if (this.#fadeFrame !== null || typeof requestAnimationFrame === 'undefined') return;
		const tick = () => {
			const audio = this.#audio;
			if (!audio || audio.paused) {
				this.#fadeFrame = null;
				return;
			}
			const remaining = audio.duration - audio.currentTime;
			const fade = Number.isFinite(remaining) && remaining < FADE_END_SECONDS ? Math.max(0, remaining / FADE_END_SECONDS) : 1;
			if (fade !== this.#fade) {
				this.#fade = fade;
				this.#applyVolume();
			}
			this.#fadeFrame = requestAnimationFrame(tick);
		};
		this.#fadeFrame = requestAnimationFrame(tick);
	}

	#stopFadeLoop() {
		if (this.#fadeFrame !== null && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.#fadeFrame);
		this.#fadeFrame = null;
	}

	/** Fades the playing clip out quickly, then pauses it – unless a newer request took over. */
	#fadeOutAndPause(request: number) {
		const audio = this.#audio;
		if (!audio || audio.paused) {
			audio?.pause();
			return;
		}
		this.#stopFadeLoop();
		const from = this.#fade;
		const started = performance.now();
		const step = () => {
			if (request !== this.#request) return;
			const t = Math.min(1, (performance.now() - started) / FADE_STOP_MS);
			this.#fade = from * (1 - t);
			this.#applyVolume();
			if (t < 1) requestAnimationFrame(step);
			else audio.pause();
		};
		requestAnimationFrame(step);
	}

	#isSilence(src: string): boolean {
		return !!this.#silence && src === this.#silence;
	}

	#clearRetry() {
		if (this.#retryTimer) clearTimeout(this.#retryTimer);
		this.#retryTimer = null;
	}

	#fail() {
		this.#clearRetry();
		this.#wantPlaying = false;
		reportClipFailure(this.url, clipErrorType(this.#audio?.error));
		this.#audio?.pause();
		this.failed = true;
		this.loading = false;
		this.playing = false;
	}

	// Jump to where the song should be by the server's clock (a late or slow start catches up)
	#seekToPosition() {
		const audio = this.#audio;
		const target = this.#position?.();
		if (!audio || target == null || !this.#wantPlaying || this.#isSilence(audio.src)) return;
		const end = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration - 0.25 : target;
		const clamped = Math.max(0, Math.min(target, end));
		if (Math.abs(audio.currentTime - clamped) > SEEK_THRESHOLD_SECONDS) {
			log('seek to', clamped.toFixed(1));
			try {
				audio.currentTime = clamped;
			} catch {
				// Not seekable yet; the next loadedmetadata tries again
			}
		}
	}

	/**
	 * Call synchronously inside every click/keydown handler of the host (Start, "Starta första
	 * frågan", Nästa). Until a play() has really succeeded, it plays something inside the gesture so
	 * later automatic play() calls are allowed. Harmless outside a gesture and once unlocked.
	 */
	unlock() {
		const audio = this.#element();
		if (!audio || this.#unlocked || !audio.paused) return;
		if (this.url && !this.#isSilence(audio.src)) {
			// A song is loaded: play it muted for a moment to earn the permission, then put it back
			const time = audio.currentTime;
			audio.muted = true;
			audio
				.play()
				.then(() => {
					this.#unlocked = true;
					log('unlocked (muted song)');
					if (!this.#wantPlaying) audio.pause();
					audio.currentTime = time;
				})
				.catch((error: unknown) => log('unlock failed', error))
				.finally(() => (audio.muted = false));
			return;
		}
		this.#silence ??= silentWavUrl();
		audio.src = this.#silence;
		audio
			.play()
			.then(() => {
				this.#unlocked = true;
				log('unlocked (silence)');
				// Don't interrupt a song that started meanwhile
				if (this.#isSilence(audio.src)) audio.pause();
			})
			.catch((error: unknown) => log('unlock failed', error));
	}

	/** Loads a song without playing it (resets position). No-op if it's already loaded. */
	load(url: string | null | undefined) {
		const audio = this.#element();
		if (!audio || !url || this.url === url) return;
		log('load', url);
		audio.pause();
		audio.src = url;
		this.url = url;
		this.progress = 0;
		this.failed = false;
	}

	/**
	 * Starts (or resumes) a song. Shows the "tap to play" button if the browser blocks it, and
	 * marks the clip as failed if it can't be played at all. Retries once if it hasn't started
	 * within a couple of seconds.
	 */
	async play(url?: string | null, options: PlayOptions = {}) {
		const audio = this.#element();
		if (!audio) return;
		if (url) this.load(url);
		if (!this.url) return;

		const request = ++this.#request;
		this.#wantPlaying = true;
		this.#fade = 1;
		this.#applyVolume();
		this.#position = options.position ?? this.#position;
		this.blocked = false;
		this.failed = false;
		this.loading = true;
		this.#clearRetry();
		this.#seekToPosition();
		await this.#attempt(request, true);

		// A watchdog for clips that neither play nor fail (stalled network, a swallowed AbortError)
		if (request !== this.#request) return;
		this.#retryTimer = setTimeout(() => {
			if (request === this.#request && this.#wantPlaying && audio.paused && !this.blocked && !this.failed) {
				log('not playing after', RETRY_AFTER_MS, 'ms – retrying');
				void this.#attempt(request, false);
			}
		}, RETRY_AFTER_MS);
	}

	async #attempt(request: number, mayRetry: boolean) {
		const audio = this.#audio;
		if (!audio) return;
		try {
			await audio.play();
			if (request !== this.#request) return;
			this.#unlocked = true;
			this.blocked = false;
			this.#seekToPosition();
		} catch (error) {
			if (request !== this.#request || !this.#wantPlaying) return;
			const name = error instanceof DOMException ? error.name : 'Error';
			log('play() failed:', name, error);
			if (name === 'NotAllowedError') {
				this.blocked = true;
				this.loading = false;
			} else if (name === 'NotSupportedError') {
				this.#fail();
			} else if (name === 'AbortError' && mayRetry) {
				// Interrupted by a src change or pause(); try again once it's the current song
				await new Promise((resolve) => setTimeout(resolve, 250));
				if (request === this.#request && this.#wantPlaying) await this.#attempt(request, false);
			} else {
				this.loading = false;
			}
		}
	}

	pause() {
		this.#wantPlaying = false;
		this.#clearRetry();
		this.#audio?.pause();
	}

	/** Play/pause for the button, Space and the remote. */
	async toggle(url?: string | null) {
		const audio = this.#element();
		if (!audio) return;
		if (url && url !== this.url) {
			await this.play(url);
		} else if (audio.paused) {
			await this.play();
		} else {
			this.pause();
		}
	}

	/**
	 * Stops the song (standings, end of game, leaving the page). The element and its source stay,
	 * so it keeps its permission to play the next song without a tap.
	 */
	stop() {
		const request = ++this.#request;
		this.#wantPlaying = false;
		this.#position = null;
		this.#clearRetry();
		this.#fadeOutAndPause(request);
		this.url = null;
		this.progress = 0;
		this.playing = false;
		this.loading = false;
		this.blocked = false;
		this.failed = false;
	}

	/** Warms the browser cache for the next song so it starts without delay. */
	prefetch(url: string | null | undefined) {
		if (!url || typeof window === 'undefined' || url === this.url) return;
		if (this.#prefetched?.src === url) return;
		const next = new Audio();
		next.preload = 'auto';
		next.src = url;
		// Kept so it isn't garbage-collected before it has loaded
		this.#prefetched = next;
	}
}

export const hostAudio = new HostAudio();
