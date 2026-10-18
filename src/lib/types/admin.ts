import type { PublicationStatus, UserRole } from './api';

/** Counts shown as badges in the admin sidebar. */
export interface AdminBadges {
	pendingReview: number;
	openReports: number;
	unreadMessages: number;
	moderationFlagged: number;
	/** Songs whose clip failed to play in the last 24 hours. */
	songPlaybackFailures: number;
}

export interface SongPlaybackFailure {
	songId: string;
	title: string;
	artist: string;
	failures: number;
	lastFailedAt: string;
	/** Failures per error type: network, decode, unsupported, aborted, stalled, unknown. */
	errorTypes: Record<string, number>;
	/** Failures per place it was played: host, tv, solo, daily, quick, party, other. */
	sources: Record<string, number>;
	failedHosts: string[];
	currentPreviewHost: string | null;
	hasPreview: boolean;
	quizCount: number;
}

export interface SongPlaybackFailuresPage {
	items: SongPlaybackFailure[];
	totalCount: number;
	page: number;
	pageSize: number;
}

export interface SongQuiz {
	id: string;
	title: string;
	publicationStatus: string;
	isPartyOnly: boolean;
}

export type SongPlaybackAction = 'refresh-preview' | 'remove-preview' | 'resolve';

export interface SongPlaybackActionResult {
	hasPreview: boolean;
	previewHost: string | null;
}

export interface AdminStatsTotals {
	users: number;
	verifiedUsers: number;
	quizzes: number;
	publishedQuizzes: number;
	pendingReview: number;
	openReports: number;
	unreadMessages: number;
	songs: number;
	plays: number;
	dailyPlayersToday: number;
	creditsPurchased: number;
}

export interface AdminStatsPeriodValues {
	signups: number;
	quizzesCreated: number;
	plays: number;
	revenueSek: number;
}

export interface AdminStatsPeriod extends AdminStatsPeriodValues {
	days: number;
	previous: AdminStatsPeriodValues;
}

export interface AdminStatsPoint {
	/** YYYY-MM-DD */
	date: string;
	signups: number;
	quizzesCreated: number;
	plays: number;
	dailyPlayers: number;
	revenueSek: number;
}

export interface AdminRecentUser {
	id: string;
	displayName: string;
	email: string;
	createdOnUtc: string;
	emailVerified: boolean;
}

export interface AdminRecentQuiz {
	id: string;
	title: string;
	ownerDisplayName: string | null;
	publicationStatus: PublicationStatus;
	createdOnUtc: string;
}

export interface AdminStats {
	totals: AdminStatsTotals;
	period: AdminStatsPeriod;
	series: AdminStatsPoint[];
	recentUsers: AdminRecentUser[];
	recentQuizzes: AdminRecentQuiz[];
}

export interface PagedResult<T> {
	items: T[];
	totalCount: number;
	page: number;
	pageSize: number;
}

export type SortDirection = 'asc' | 'desc';

export interface AdminUserListItem {
	id: string;
	email: string;
	displayName: string;
	username: string | null;
	role: UserRole;
	emailVerified: boolean;
	createdOnUtc: string | null;
	lastSeenOnUtc: string | null;
	quizCount: number;
	creditBalance: number;
	authProvider: 'email' | 'google' | 'both';
}

export interface AdminUserQuiz {
	id: string;
	title: string;
	publicationStatus: PublicationStatus;
	createdOnUtc: string | null;
}

export interface AdminCreditTransaction {
	id: string;
	type: string;
	amount: number;
	balanceAfter: number;
	timestamp: string;
	description: string | null;
	quizId: string | null;
}

export interface AdminUserDetail extends AdminUserListItem {
	quizzes: AdminUserQuiz[];
	creditTransactions: AdminCreditTransaction[];
}

export interface AdminUsersParams {
	page?: number;
	pageSize?: number;
	search?: string;
	role?: UserRole | '';
	verified?: boolean | null;
	sort?: AdminUserSort;
	dir?: SortDirection;
}

export type AdminUserSort = 'createdOnUtc' | 'lastSeenOnUtc' | 'email' | 'displayName' | 'quizCount';

export type AdminQuizSort = 'createdOnUtc' | 'title' | 'plays' | 'rating';
