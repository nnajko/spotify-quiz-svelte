// Types for automated quiz moderation (admin only).

export type ModerationMode = 'Off' | 'Shadow' | 'Auto';
export type ModerationDecision = 'Approve' | 'RequestChanges' | 'NeedsHuman';
export type ModerationAction = 'None' | 'AutoApproved' | 'ChangesRequested' | 'LeftForHuman' | 'Stale';
export type ModerationTermKind = 'Deny' | 'Allow';

export interface ModerationWordListHit {
	term: string;
	/** profanity | slur | hate | custom */
	category: string;
	field: string;
	snippet: string;
	matched: string;
	/** The word also appears in a linked song's title or artist (often a legitimate song title). */
	inSongMetadata: boolean;
}

export interface QuizModerationReview {
	id: string;
	quizId: string;
	createdAt: string;
	mode: ModerationMode;
	deterministicChecksPassed: boolean;
	deterministicIssues: string[];
	wordListHits: ModerationWordListHit[];
	aiDecision: ModerationDecision | null;
	aiConfidence: number | null;
	aiCategories: string[];
	aiOffendingFields: string[];
	aiReasonForAdmin: string | null;
	aiFeedbackForUser: string | null;
	aiError: string | null;
	modelName: string | null;
	durationMs: number;
	finalDecision: ModerationDecision;
	appliedAction: ModerationAction;
}

export interface ModerationDisagreement {
	quizId: string;
	quizTitle: string;
	aiDecision: ModerationDecision;
	aiConfidence: number | null;
	aiCategories: string[];
	aiReasonForAdmin: string | null;
	wordListHitCount: number;
	humanDecision: 'Approved' | 'Rejected';
	reviewedAt: string;
}

export interface ModerationOverview {
	mode: ModerationMode;
	autoApproveMinConfidence: number;
	modelName: string;
	builtInDenyTermCount: number;
	customDenyTermCount: number;
	customAllowTermCount: number;
	days: number;
	reviewsInPeriod: number;
	wouldApprove: number;
	wouldRequestChanges: number;
	wouldLeaveForHuman: number;
	compared: number;
	agreements: number;
	disagreements: number;
	deferredToHuman: number;
	agreementRate: number | null;
	disagreementList: ModerationDisagreement[];
}

export interface ModerationTerm {
	id: string;
	term: string;
	kind: ModerationTermKind;
	note: string | null;
	createdAt: string;
}
