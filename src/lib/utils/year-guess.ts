/**
 * "Gissa året" rules, mirroring the backend's YearGuessScoring: 3 points for the exact year,
 * 2 within ±2 years, 1 within ±5 years. Only songs with a checked original year get the step.
 */
export const YEAR_MIN = 1950;
export const YEAR_EXACT_POINTS = 3;

export function yearMax(): number {
	return new Date().getFullYear();
}

/** A sensible starting point for the slider: the middle of its range, rounded to a decade. */
export function defaultYearGuess(): number {
	return Math.round((YEAR_MIN + yearMax()) / 20) * 10;
}

export function yearGuessPoints(guess: number | null | undefined, year: number | null | undefined): number {
	if (guess == null || year == null) return 0;
	const diff = Math.abs(guess - year);
	if (diff === 0) return YEAR_EXACT_POINTS;
	if (diff <= 2) return 2;
	if (diff <= 5) return 1;
	return 0;
}

/** The year to ask about, or null when the song has no year step. */
export function eligibleYear(song: { year: number; yearVerified?: boolean } | null | undefined): number | null {
	if (!song?.yearVerified || song.year < 1900 || song.year > yearMax()) return null;
	return song.year;
}
