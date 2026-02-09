/**
 * Fuzzy matching utilities for artist name comparison
 * Uses Levenshtein distance with normalization for flexible matching
 */

/**
 * Calculate the Levenshtein distance between two strings
 * (minimum number of single-character edits to transform one string into another)
 */
function levenshteinDistance(a: string, b: string): number {
	const matrix: number[][] = [];

	// Initialize matrix
	for (let i = 0; i <= b.length; i++) {
		matrix[i] = [i];
	}
	for (let j = 0; j <= a.length; j++) {
		matrix[0][j] = j;
	}

	// Fill in the rest of the matrix
	for (let i = 1; i <= b.length; i++) {
		for (let j = 1; j <= a.length; j++) {
			if (b.charAt(i - 1) === a.charAt(j - 1)) {
				matrix[i][j] = matrix[i - 1][j - 1];
			} else {
				matrix[i][j] = Math.min(
					matrix[i - 1][j - 1] + 1, // substitution
					matrix[i][j - 1] + 1, // insertion
					matrix[i - 1][j] + 1 // deletion
				);
			}
		}
	}

	return matrix[b.length][a.length];
}

/**
 * Normalize an artist/band name for comparison:
 * - Convert to lowercase
 * - Remove "the " prefix
 * - Remove common punctuation (/, -, ', ., &)
 * - Collapse multiple spaces to single space
 * - Trim whitespace
 */
function normalizeArtistName(name: string): string {
	if (!name) return '';

	return name
		.toLowerCase()
		.replace(/^the\s+/i, '') // Remove "the " prefix
		.replace(/[\/\-'\.&,!?()[\]{}]/g, '') // Remove punctuation
		.replace(/\s+/g, ' ') // Collapse multiple spaces
		.trim();
}

/**
 * Calculate similarity percentage between two strings (0-100)
 * Higher percentage means more similar
 */
function similarityPercentage(a: string, b: string): number {
	if (a === b) return 100;
	if (a.length === 0 || b.length === 0) return 0;

	const distance = levenshteinDistance(a, b);
	const maxLength = Math.max(a.length, b.length);
	return Math.round(((maxLength - distance) / maxLength) * 100);
}

/**
 * Check if user's artist answer matches the correct answer
 * Uses fuzzy matching with 80% similarity threshold after normalization
 *
 * @param userAnswer - The user's input
 * @param correctAnswer - The correct artist name
 * @returns true if the answer is close enough (≥80% similarity)
 */
export function isArtistMatch(
	userAnswer: string | undefined,
	correctAnswer: string | undefined
): boolean {
	if (!userAnswer || !correctAnswer) return false;

	const normalizedUser = normalizeArtistName(userAnswer);
	const normalizedCorrect = normalizeArtistName(correctAnswer);

	// Exact match after normalization
	if (normalizedUser === normalizedCorrect) return true;

	// Check similarity percentage (threshold: 80%)
	const similarity = similarityPercentage(normalizedUser, normalizedCorrect);
	return similarity >= 80;
}

/**
 * Standard exact match comparison for question answers
 * (case-insensitive, trimmed)
 */
export function isExactMatch(
	userAnswer: string | undefined,
	correctAnswer: string | undefined
): boolean {
	if (!userAnswer || !correctAnswer) return false;
	return userAnswer.toLowerCase().trim() === correctAnswer.toLowerCase().trim();
}
