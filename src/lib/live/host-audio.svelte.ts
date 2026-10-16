/**
 * One shared audio element for the host screen.
 *
 * Browsers (Safari/iOS in particular) only let a page start audio from a user gesture. A single
 * element that has been played once inside a click keeps that permission, so the host screen
 * "unlocks" it in the Start click and afterwards only swaps `src` for each song. That lets a song
 * start automatically when the server opens a question, and lets the phone remote play/pause.
 */

// 0.1 s of 8 kHz 8-bit mono silence, built once: playing it inside the click unlocks the element.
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

class HostAudio {
	playing = $state(false);
	loading = $state(false);
	/** 0..1 through the current clip */
	progress = $state(0);
	/** The browser refused to start playback without a tap; the host screen shows a button. */
	blocked = $state(false);
	/** The song currently loaded (null after stop). */
	url = $state<string | null>(null);

	#audio: HTMLAudioElement | null = null;
	#silence: string | null = null;
	#unlocked = false;

	#element(): HTMLAudioElement | null {
		if (typeof window === 'undefined') return null;
		if (this.#audio) return this.#audio;
		const audio = new Audio();
		audio.preload = 'auto';
		audio.addEventListener('play', () => (this.playing = true));
		audio.addEventListener('pause', () => (this.playing = false));
		audio.addEventListener('ended', () => {
			this.playing = false;
			this.progress = 1;
		});
		audio.addEventListener('timeupdate', () => {
			if (audio.duration > 0 && !audio.src.startsWith('blob:')) this.progress = audio.currentTime / audio.duration;
		});
		this.#audio = audio;
		return audio;
	}

	/**
	 * Call synchronously inside a click/keydown handler (Start, "Starta första frågan"). Plays a
	 * moment of silence so later automatic play() calls are allowed. Harmless outside a gesture.
	 */
	unlock() {
		if (this.#unlocked) return;
		const audio = this.#element();
		// With a song loaded, the caller's own play() in the same gesture does the unlocking
		if (!audio || this.url) return;
		this.#silence ??= silentWavUrl();
		audio.src = this.#silence;
		const attempt = audio.play();
		this.#unlocked = true;
		attempt
			?.then(() => {
				// Don't interrupt a song that started meanwhile
				if (audio.src === this.#silence) audio.pause();
			})
			.catch(() => {
				// Not in a gesture: try again on the next one
				this.#unlocked = false;
			});
	}

	/** Loads a song without playing it (resets position). No-op if it's already loaded. */
	load(url: string | null | undefined) {
		const audio = this.#element();
		if (!audio || !url || this.url === url) return;
		audio.pause();
		audio.src = url;
		audio.currentTime = 0;
		this.url = url;
		this.progress = 0;
	}

	/** Starts (or restarts) a song. Shows the "tap to play" button if the browser blocks it. */
	async play(url?: string | null) {
		const audio = this.#element();
		if (!audio) return;
		if (url) this.load(url);
		if (!this.url) return;
		this.loading = true;
		try {
			await audio.play();
			this.#unlocked = true;
			this.blocked = false;
		} catch (error) {
			if (error instanceof DOMException && error.name === 'NotAllowedError') this.blocked = true;
		} finally {
			this.loading = false;
		}
	}

	pause() {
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
			audio.pause();
		}
	}

	/** Stops and unloads the song (standings, end of game, leaving the page). */
	stop() {
		const audio = this.#audio;
		if (audio) {
			audio.pause();
			audio.removeAttribute('src');
			audio.load();
		}
		this.url = null;
		this.progress = 0;
		this.playing = false;
		this.blocked = false;
	}

	/** Warms the browser cache for the next song so it starts without delay. */
	prefetch(url: string | null | undefined) {
		if (!url || typeof window === 'undefined' || url === this.url) return;
		const next = new Audio();
		next.preload = 'auto';
		next.src = url;
	}
}

export const hostAudio = new HostAudio();
