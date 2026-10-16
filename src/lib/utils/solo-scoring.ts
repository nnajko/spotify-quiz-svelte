import type { Question, Quiz } from '$lib/types/api';
import { isArtistMatch, isExactMatch } from '$lib/utils/fuzzy-match';
import { YEAR_EXACT_POINTS, eligibleYear, yearGuessPoints } from '$lib/utils/year-guess';

export type SoloAnswer = { answer: string; artist: string; year?: number | null };

/**
 * Solo scoring, mirroring the backend's SubmitQuizScoreCommand: 1 point each for the artist and
 * the answer, doubled in the final round when the quiz has two or more rounds. "Gissa året"
 * points (3/2/1, also doubled) are kept separate and don't count on the leaderboard.
 * Trivia questions (multiple choice) have no artist: the answer is the chosen option, 1 point.
 */
export function finalSectionId(quiz: Quiz | null): string | null {
	const rounds = quiz?.sections.filter((s) => s.questions.length > 0) ?? [];
	return rounds.length >= 2 ? rounds[rounds.length - 1].id : null;
}

export function scoreSolo(quiz: Quiz | null, answers: Record<string, SoloAnswer>) {
	const finalId = finalSectionId(quiz);
	let points = 0;
	let maxPoints = 0;
	let correctAnswers = 0;
	let correctArtists = 0;
	let yearPoints = 0;
	let maxYearPoints = 0;
	for (const section of quiz?.sections ?? []) {
		const multiplier = section.id === finalId ? 2 : 1;
		for (const question of section.questions) {
			const given = answers[question.id];
			const isTrivia = isTriviaQuestion(question);
			const answerCorrect = isExactMatch(given?.answer, question.answer);
			const artistCorrect = !isTrivia && isArtistMatch(given?.artist, question.song?.artist);
			correctAnswers += answerCorrect ? 1 : 0;
			correctArtists += artistCorrect ? 1 : 0;
			points += ((answerCorrect ? 1 : 0) + (artistCorrect ? 1 : 0)) * multiplier;
			maxPoints += (isTrivia ? 1 : 2) * multiplier;
			const year = eligibleYear(question.song);
			if (year !== null) {
				maxYearPoints += YEAR_EXACT_POINTS * multiplier;
				yearPoints += yearGuessPoints(given?.year, year) * multiplier;
			}
		}
	}
	return { points, maxPoints, correctAnswers, correctArtists, yearPoints, maxYearPoints, finalSectionId: finalId };
}

/** A multiple-choice trivia question (no song, four options). */
export function isTriviaQuestion(question: Pick<Question, 'options'>): boolean {
	return (question.options?.length ?? 0) === 4;
}

/** Multiple choice (party and trivia live games): 10 for the right option plus a speed bonus. */
export const CHOICE_POINTS = 10;
export const CHOICE_MAX_SPEED_BONUS = 10;
export const CHOICE_SPEED_WINDOW_SECONDS = 20;

/**
 * Points for one multiple-choice answer, mirroring the server's LiveGame.CalculateChoicePoints:
 * 10 when right, plus a bonus from 10 (instant) down to 0 at 20 seconds, doubled in the final.
 */
export function choicePoints(correct: boolean, elapsedSeconds: number, finalRound = false): number {
	if (!correct) return 0;
	const remaining = 1 - Math.min(Math.max(elapsedSeconds / CHOICE_SPEED_WINDOW_SECONDS, 0), 1);
	const speed = Math.round(CHOICE_MAX_SPEED_BONUS * remaining);
	return (CHOICE_POINTS + speed) * (finalRound ? 2 : 1);
}
