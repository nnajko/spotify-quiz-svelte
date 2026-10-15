import type { Quiz } from '$lib/types/api';
import { isArtistMatch, isExactMatch } from '$lib/utils/fuzzy-match';
import { YEAR_EXACT_POINTS, eligibleYear, yearGuessPoints } from '$lib/utils/year-guess';

export type SoloAnswer = { answer: string; artist: string; year?: number | null };

/**
 * Solo scoring, mirroring the backend's SubmitQuizScoreCommand: 1 point each for the artist and
 * the answer, doubled in the final round when the quiz has two or more rounds. "Gissa året"
 * points (3/2/1, also doubled) are kept separate and don't count on the leaderboard.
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
			const answerCorrect = isExactMatch(given?.answer, question.answer);
			const artistCorrect = isArtistMatch(given?.artist, question.song?.artist);
			correctAnswers += answerCorrect ? 1 : 0;
			correctArtists += artistCorrect ? 1 : 0;
			points += ((answerCorrect ? 1 : 0) + (artistCorrect ? 1 : 0)) * multiplier;
			maxPoints += 2 * multiplier;
			const year = eligibleYear(question.song);
			if (year !== null) {
				maxYearPoints += YEAR_EXACT_POINTS * multiplier;
				yearPoints += yearGuessPoints(given?.year, year) * multiplier;
			}
		}
	}
	return { points, maxPoints, correctAnswers, correctArtists, yearPoints, maxYearPoints, finalSectionId: finalId };
}
