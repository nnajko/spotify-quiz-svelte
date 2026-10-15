import type { QuizStyle } from './api';

/** A season in the backoffice overview (GET /api/admin/seasons). */
export interface AdminSeason {
	slug: string;
	name: string;
	quizCount: number;
	publishedCount: number;
}

/** A curated quiz in a season's list (GET/PUT /api/admin/seasons/{slug}/quizzes). */
export interface AdminSeasonQuiz {
	quizId: string;
	title: string;
	publicationStatus: string;
	ownerDisplayName?: string | null;
	coverImageThumbUrl?: string | null;
	songCount: number;
	sortOrder: number;
	addedOnUtc: string;
}

/** POST /api/admin/quizzes/generate */
export interface AdminGenerateQuizRequest {
	playlistUrls: string[];
	style?: QuizStyle;
	length?: 'Short' | 'Medium' | 'Long';
	theme?: string;
	promptGuidance?: string;
	addToSeason?: string;
	publishImmediately?: boolean;
}

export interface AdminGenerateQuizResponse {
	identifier: string;
	quizId?: string | null;
}

export interface QuizPromptPreview {
	prompt: string;
}
