import { getUserCredits } from '$lib/api/credits';
import { translateError } from '$lib/utils/translate-error';
import type { CreditInfo } from '$lib/types/api';

// Reactive state using Svelte 5 runes
let available = $state(0);
let creditsList = $state<CreditInfo[]>([]);
let canGenerate = $state(false);
let maxSongs = $state(10);
let nextGenerationAllowedAt = $state<Date | null>(null);
let isLoading = $state(false);
let error = $state<string | null>(null);
let lastFetched = $state<Date | null>(null);

// Derived state
const hasCredits = $derived(available > 0);
const minutesUntilNextGeneration = $derived(() => {
	if (!nextGenerationAllowedAt) return 0;
	const diff = nextGenerationAllowedAt.getTime() - Date.now();
	return Math.max(0, Math.ceil(diff / 60000));
});

// One request at a time: pages and the navbar may ask at the same moment.
let inFlight: Promise<boolean> | null = null;

// Fetch user credits from API
function fetchCredits(): Promise<boolean> {
	inFlight ??= doFetchCredits().finally(() => {
		inFlight = null;
	});
	return inFlight;
}

async function doFetchCredits(): Promise<boolean> {
	isLoading = true;
	error = null;

	const result = await getUserCredits();

	if (result.success) {
		available = result.data.available;
		creditsList = result.data.credits;
		canGenerate = result.data.canGenerate;
		maxSongs = result.data.maxSongs;
		nextGenerationAllowedAt = result.data.nextGenerationAllowedAt
			? new Date(result.data.nextGenerationAllowedAt)
			: null;
		lastFetched = new Date();
		isLoading = false;
		return true;
	} else {
		error = translateError(result.error);
		isLoading = false;
		return false;
	}
}

// Refresh credits if stale (older than 1 minute)
async function refreshIfStale(): Promise<void> {
	if (!lastFetched || Date.now() - lastFetched.getTime() > 60000) {
		await fetchCredits();
	}
}

// Reset credits state (e.g., on logout)
function reset(): void {
	available = 0;
	creditsList = [];
	canGenerate = false;
	maxSongs = 10;
	nextGenerationAllowedAt = null;
	isLoading = false;
	error = null;
	lastFetched = null;
}

// Export as a single credits object for cleaner imports
export const credits = {
	get available() {
		return available;
	},
	get credits() {
		return creditsList;
	},
	get canGenerate() {
		return canGenerate;
	},
	get maxSongs() {
		return maxSongs;
	},
	get nextGenerationAllowedAt() {
		return nextGenerationAllowedAt;
	},
	get hasCredits() {
		return hasCredits;
	},
	get minutesUntilNextGeneration() {
		return minutesUntilNextGeneration();
	},
	get isLoading() {
		return isLoading;
	},
	get error() {
		return error;
	},
	fetch: fetchCredits,
	refreshIfStale,
	reset,
	clearError: () => {
		error = null;
	}
};
