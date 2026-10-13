/** Rough playing time for a quiz, used for the length picker and on the quiz page. */
const SOLO_SECONDS_PER_QUESTION = 50;
const GUEST_MINUTES_PER_QUESTION = 1.75;

export function estimateSoloMinutes(questions: number): number {
	return Math.max(1, Math.round((questions * SOLO_SECONDS_PER_QUESTION) / 60));
}

/** Rounded to 5 minutes – with guests the pace varies too much for more precision. */
export function estimateGuestMinutes(questions: number): number {
	return Math.max(5, Math.round((questions * GUEST_MINUTES_PER_QUESTION) / 5) * 5);
}

export type QuizLength = 'Short' | 'Medium' | 'Long';

export const QUIZ_LENGTH_SONGS: Record<QuizLength, number> = { Short: 10, Medium: 15, Long: 25 };
