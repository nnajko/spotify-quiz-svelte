import { getValidAccessToken, isSpotifyConnected, getAvailableDevices, transferPlayback, pausePlayback, resumePlayback, getPlaybackState, type SpotifyDevice } from '$lib/api/spotify';

// Types for Spotify Web Playback SDK
interface SpotifyPlayer {
	connect(): Promise<boolean>;
	disconnect(): void;
	addListener(event: string, callback: (state: unknown) => void): boolean;
	removeListener(event: string, callback?: (state: unknown) => void): boolean;
	getCurrentState(): Promise<SpotifyPlaybackState | null>;
	setName(name: string): Promise<void>;
	getVolume(): Promise<number>;
	setVolume(volume: number): Promise<void>;
	pause(): Promise<void>;
	resume(): Promise<void>;
	togglePlay(): Promise<void>;
	seek(position_ms: number): Promise<void>;
	previousTrack(): Promise<void>;
	nextTrack(): Promise<void>;
}

interface SpotifyPlaybackState {
	context: {
		uri: string | null;
		metadata: Record<string, unknown>;
	};
	disallows: {
		pausing: boolean;
		peeking_next: boolean;
		peeking_prev: boolean;
		resuming: boolean;
		seeking: boolean;
		skipping_next: boolean;
		skipping_prev: boolean;
	};
	paused: boolean;
	position: number;
	duration: number;
	repeat_mode: number;
	shuffle: boolean;
	track_window: {
		current_track: SpotifyTrack;
		previous_tracks: SpotifyTrack[];
		next_tracks: SpotifyTrack[];
	};
}

interface SpotifyTrack {
	uri: string;
	id: string | null;
	type: 'track' | 'episode' | 'ad';
	media_type: 'audio' | 'video';
	name: string;
	is_playable: boolean;
	album: {
		uri: string;
		name: string;
		images: { url: string }[];
	};
	artists: { uri: string; name: string }[];
}

declare global {
	interface Window {
		Spotify: {
			Player: new (options: {
				name: string;
				getOAuthToken: (cb: (token: string) => void) => void;
				volume?: number;
			}) => SpotifyPlayer;
		};
		onSpotifyWebPlaybackSDKReady: () => void;
	}
}

// State
let player = $state<SpotifyPlayer | null>(null);
let deviceId = $state<string | null>(null);
let isReady = $state(false);
let isConnecting = $state(false);
let isPlaying = $state(false);
let currentTrack = $state<SpotifyTrack | null>(null);
let position = $state(0);
let duration = $state(0);
let volume = $state(0.5);
let error = $state<string | null>(null);
let sdkLoaded = $state(false);

// Device selection state
let availableDevices = $state<SpotifyDevice[]>([]);
let selectedDeviceId = $state<string | null>(null); // null = use SDK device (default)
let isFetchingDevices = $state(false);

// Polling state for external device playback sync
let pollingInterval: ReturnType<typeof setInterval> | null = null;
const POLLING_INTERVAL_MS = 3000;

// Derived
const isConnected = $derived(isReady && deviceId !== null);
const canPlay = $derived(isConnected && !isConnecting);
// The active device ID is either the user-selected device or the SDK device
const activeDeviceId = $derived(selectedDeviceId ?? deviceId);

// Load the Spotify SDK script
function loadSpotifySDK(): Promise<void> {
	return new Promise((resolve, reject) => {
		if (sdkLoaded || window.Spotify) {
			sdkLoaded = true;
			resolve();
			return;
		}

		const script = document.createElement('script');
		script.src = 'https://sdk.scdn.co/spotify-player.js';
		script.async = true;

		script.onerror = () => {
			reject(new Error('Failed to load Spotify SDK'));
		};

		window.onSpotifyWebPlaybackSDKReady = () => {
			sdkLoaded = true;
			resolve();
		};

		document.body.appendChild(script);
	});
}

// Initialize the player
async function initializePlayer(): Promise<boolean> {
	// Check if we have a connection (token data exists)
	if (!isSpotifyConnected()) {
		error = 'No Spotify token available. Please connect your Spotify account.';
		return false;
	}

	// Get a valid token (will refresh if needed)
	const token = await getValidAccessToken();
	if (!token) {
		error = 'Failed to get Spotify token. Please reconnect your Spotify account.';
		return false;
	}

	if (isConnecting || isReady) {
		return isReady;
	}

	isConnecting = true;
	error = null;

	try {
		await loadSpotifySDK();

		player = new window.Spotify.Player({
			name: 'Quizlas Player',
			getOAuthToken: async (cb) => {
				// Always get a fresh valid token when SDK requests it
				const currentToken = await getValidAccessToken();
				if (currentToken) {
					cb(currentToken);
				}
			},
			volume: volume
		});

		// Error handling
		player.addListener('initialization_error', (state: unknown) => {
			const { message } = state as { message: string };
			console.error('Initialization error:', message);
			error = `Initialization error: ${message}`;
		});

		player.addListener('authentication_error', (state: unknown) => {
			const { message } = state as { message: string };
			console.error('Authentication error:', message);
			error = `Authentication error: ${message}. Please reconnect your Spotify account.`;
		});

		player.addListener('account_error', (state: unknown) => {
			const { message } = state as { message: string };
			console.error('Account error:', message);
			error = `Account error: ${message}. Spotify Premium is required.`;
		});

		player.addListener('playback_error', (state: unknown) => {
			const { message } = state as { message: string };
			console.error('Playback error:', message);
			error = `Playback error: ${message}`;
		});

		// Ready
		player.addListener('ready', (state: unknown) => {
			const { device_id } = state as { device_id: string };
			console.log('Spotify Player ready with device ID:', device_id);
			deviceId = device_id;
			isReady = true;
			isConnecting = false;
		});

		// Not ready
		player.addListener('not_ready', (state: unknown) => {
			const { device_id } = state as { device_id: string };
			console.log('Device ID went offline:', device_id);
			if (deviceId === device_id) {
				isReady = false;
			}
		});

		// Player state changed
		player.addListener('player_state_changed', (state: unknown) => {
			const playbackState = state as SpotifyPlaybackState | null;
			if (!playbackState) {
				isPlaying = false;
				currentTrack = null;
				return;
			}

			isPlaying = !playbackState.paused;
			position = playbackState.position;
			currentTrack = playbackState.track_window.current_track;
			duration = playbackState.duration;
		});

		// Connect
		const connected = await player.connect();
		if (!connected) {
			throw new Error('Failed to connect to Spotify');
		}

		return true;
	} catch (err) {
		console.error('Error initializing Spotify player:', err);
		error = err instanceof Error ? err.message : 'Failed to initialize Spotify player';
		isConnecting = false;
		return false;
	}
}

// Play a track
async function playTrack(spotifyTrackId: string): Promise<boolean> {
	// Use selected device if set, otherwise use SDK device
	const targetDeviceId = selectedDeviceId ?? deviceId;
	
	if (!targetDeviceId) {
		error = 'Player not ready. Please connect your Spotify account.';
		return false;
	}

	// Get a valid token (will refresh if needed)
	const token = await getValidAccessToken();
	if (!token) {
		error = 'Failed to get Spotify token. Please reconnect your Spotify account.';
		return false;
	}

	try {
		const response = await fetch(
			`https://api.spotify.com/v1/me/player/play?device_id=${targetDeviceId}`,
			{
				method: 'PUT',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					uris: [`spotify:track:${spotifyTrackId}`]
				})
			}
		);

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			throw new Error(errorData.error?.message || `HTTP ${response.status}`);
		}

		// For external devices, sync state after a short delay so the UI updates quickly
		if (selectedDeviceId) {
			isPlaying = true; // Optimistic update
			setTimeout(syncPlaybackState, 500);
		}

		return true;
	} catch (err) {
		console.error('Error playing track:', err);
		error = err instanceof Error ? err.message : 'Failed to play track';
		return false;
	}
}

// Sync playback state from Spotify API (for external device monitoring)
async function syncPlaybackState(): Promise<void> {
	if (!selectedDeviceId) return;

	const result = await getPlaybackState();
	if (result.success) {
		if (result.data) {
			isPlaying = result.data.is_playing;
			position = result.data.progress_ms ?? 0;
			duration = result.data.item?.duration_ms ?? 0;

			// Update currentTrack so UI components (compact player, etc.) show correct state
			if (result.data.item) {
				currentTrack = {
					uri: `spotify:track:${result.data.item.id}`,
					id: result.data.item.id,
					type: 'track',
					media_type: 'audio',
					name: result.data.item.name,
					is_playable: true,
					album: {
						uri: '',
						name: result.data.item.album.name,
						images: result.data.item.album.images
					},
					artists: result.data.item.artists.map(a => ({ uri: '', name: a.name }))
				};
			}
		} else {
			// No active playback
			isPlaying = false;
			currentTrack = null;
		}
	}
	// Silently ignore errors during polling to avoid spamming the UI
}

function startPolling(): void {
	stopPolling();
	pollingInterval = setInterval(syncPlaybackState, POLLING_INTERVAL_MS);
}

function stopPolling(): void {
	if (pollingInterval) {
		clearInterval(pollingInterval);
		pollingInterval = null;
	}
}

// Pause playback
async function pause(): Promise<void> {
	if (selectedDeviceId) {
		// External device - use Spotify Web API
		const result = await pausePlayback(selectedDeviceId);
		if (result.success) {
			isPlaying = false;
		} else {
			error = result.error;
		}
	} else if (player) {
		// SDK device - use player directly
		await player.pause();
	}
}

// Resume playback
async function resume(): Promise<void> {
	if (selectedDeviceId) {
		// External device - use Spotify Web API
		const result = await resumePlayback(selectedDeviceId);
		if (result.success) {
			isPlaying = true;
		} else {
			error = result.error;
		}
	} else if (player) {
		// SDK device - use player directly
		await player.resume();
	}
}

// Toggle play/pause
async function togglePlay(): Promise<void> {
	if (selectedDeviceId) {
		// External device - use Spotify Web API
		if (isPlaying) {
			await pause();
		} else {
			await resume();
		}
	} else if (player) {
		// SDK device - use player directly
		await player.togglePlay();
	}
}

// Seek to position
async function seek(positionMs: number): Promise<void> {
	if (player) {
		await player.seek(positionMs);
	}
}

// Set volume (0-1)
async function setVolume(newVolume: number): Promise<void> {
	volume = Math.max(0, Math.min(1, newVolume));
	if (player) {
		await player.setVolume(volume);
	}
}

// Fetch available devices
async function fetchDevices(): Promise<void> {
	if (isFetchingDevices) return;
	
	isFetchingDevices = true;
	error = null;
	
	try {
		const result = await getAvailableDevices();
		if (result.success) {
			availableDevices = result.data;
		} else {
			error = result.error;
		}
	} catch (err) {
		console.error('Error fetching devices:', err);
		error = err instanceof Error ? err.message : 'Failed to fetch devices';
	} finally {
		isFetchingDevices = false;
	}
}

// Select a device for playback
async function selectDevice(newDeviceId: string | null): Promise<boolean> {
	// If selecting the SDK device (null) or same device, just update state
	if (newDeviceId === null) {
		selectedDeviceId = null;
		stopPolling();
		return true;
	}
	
	// If selecting the SDK device by ID
	if (newDeviceId === deviceId) {
		selectedDeviceId = null;
		stopPolling();
		return true;
	}
	
	// Transfer playback to the new device
	const result = await transferPlayback(newDeviceId);
	if (result.success) {
		selectedDeviceId = newDeviceId;
		startPolling();
		return true;
	} else {
		error = result.error;
		return false;
	}
}

// Disconnect player
function disconnect(): void {
	stopPolling();
	if (player) {
		player.disconnect();
		player = null;
	}
	deviceId = null;
	selectedDeviceId = null;
	isReady = false;
	isPlaying = false;
	currentTrack = null;
	error = null;
}

// Export store
export const spotifyPlayer = {
	get isConnected() {
		return isConnected;
	},
	get isConnecting() {
		return isConnecting;
	},
	get isReady() {
		return isReady;
	},
	get isPlaying() {
		return isPlaying;
	},
	get currentTrack() {
		return currentTrack;
	},
	get position() {
		return position;
	},
	get duration() {
		return duration;
	},
	get volume() {
		return volume;
	},
	get error() {
		return error;
	},
	get canPlay() {
		return canPlay;
	},
	get deviceId() {
		return deviceId;
	},
	// Device selection
	get availableDevices() {
		return availableDevices;
	},
	get selectedDeviceId() {
		return selectedDeviceId;
	},
	get activeDeviceId() {
		return activeDeviceId;
	},
	get isFetchingDevices() {
		return isFetchingDevices;
	},
	initialize: initializePlayer,
	playTrack,
	pause,
	resume,
	togglePlay,
	seek,
	setVolume,
	disconnect,
	fetchDevices,
	selectDevice,
	clearError: () => {
		error = null;
	}
};
