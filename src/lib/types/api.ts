// API Types matching backend DTOs

// Auth
export interface LoginRequest {
	email: string;
	password: string;
}

export interface LoginResponse {
	accessToken: string;
	refreshToken: string;
}

export interface RegisterRequest {
	email: string;
	firstName: string;
	lastName: string;
	password: string;
	website?: string; // Honeypot field for bot detection
}

export interface LogoutRequest {
	refreshToken: string;
}

export interface ChangePasswordRequest {
	currentPassword: string;
	newPassword: string;
}

export interface ForgotPasswordRequest {
	email: string;
}

export interface ResetPasswordRequest {
	token: string;
	newPassword: string;
}

export interface VerifyEmailRequest {
	token: string;
}

export interface ResendVerificationEmailRequest {
	email: string;
}

// User Role
export type UserRole = 'User' | 'Admin';

// User
export interface User {
	id: string;
	email: string;
	firstName: string;
	lastName: string;
	role?: UserRole;
	languagePreference?: string;
	username?: string | null;
	lastSeenAt?: string | null;
}

export interface UpdateUserRequest {
	firstName: string;
	lastName: string;
	languagePreference?: string;
}

export interface UpdateLanguagePreferenceRequest {
	language: string;
}

export interface PlaylistPreviewTrack {
	identifier: string;
	title: string;
	artist: string;
}

export interface PlaylistPreview {
	trackCount: number;
	tracks: PlaylistPreviewTrack[];
}

export type BackfillState = 'Idle' | 'Running' | 'Completed' | 'Failed';

export interface BackfillStatus {
	state: BackfillState;
	startedAt?: string | null;
	completedAt?: string | null;
	total: number;
	processed: number;
	updated: number;
	noMatch: number;
	errorMessage?: string | null;
}

/** Song year re-check: job status plus how many songs still wait for a check. */
export interface SongYearRecheckStatus {
	job: BackfillStatus;
	pendingSongs: number;
	reliableSongs: number;
	totalSongs: number;
}

export interface Banner {
	id: string;
	text: string;
	isActive: boolean;
	created: string;
	linkUrl?: string | null;
	linkLabel?: string | null;
}

export interface CreateBannerRequest {
	text: string;
	activate: boolean;
	linkUrl?: string | null;
	linkLabel?: string | null;
}

export interface UpdateBannerRequest {
	text: string;
	linkUrl?: string | null;
	linkLabel?: string | null;
}

export interface PublicProfile {
	username: string;
	displayName: string;
	quizCount: number;
	quizzes: PublicQuizSummaryListItem[];
}

export interface PublicQuizSummaryListItem {
	id: string;
	title: string;
	description: string;
	sectionCount: number;
	questionCount: number;
	createdAt: string;
	coverImageUrl?: string | null;
	coverImageThumbUrl?: string | null;
	coverImageAuthor?: string | null;
	coverImageAuthorUrl?: string | null;
	kind?: QuizKind;
}

// Song
export interface Song {
	id: string;
	identifier: string; // Spotify ID
	title: string;
	artist: string;
	album: string;
	year: number;
	/** True when `year` is the checked original release year, so the song gets a "Gissa året" step. */
	yearVerified?: boolean;
	previewUrl?: string | null;
}

export interface UpdateSongRequest {
	title: string;
	artist: string;
	album: string;
	year: number;
	previewUrl?: string | null;
}

// Question
export interface Question {
	id: string;
	songId: string;
	question: string;
	answer: string;
	song?: Song;
	/** Trivia only: the three wrong answers (`answer` is the correct one). Trivia questions have no song. */
	wrongAnswers?: string[] | null;
	/** Trivia only: all four answers in the fixed A–D order. */
	options?: string[] | null;
}

/** "Music" (songs from playlists) or "Trivia" (multiple-choice questions from a topic). */
export type QuizKind = 'Music' | 'Trivia';

export interface CreateQuestionRequest {
	songId: string;
	question: string;
	answer: string;
}

export interface UpdateQuestionRequest {
	question: string;
	answer: string;
}

// Section
export interface Section {
	id: string;
	title: string;
	description: string;
	questions: Question[];
}

export interface CreateSectionRequest {
	title: string;
	description: string;
}

export interface UpdateSectionRequest {
	title: string;
	description: string;
}

export interface AddQuestionToSectionRequest {
	sectionId: string;
	questionId: string;
}

// Publication Status
export type PublicationStatus = 'Draft' | 'PendingApproval' | 'Approved' | 'Rejected';

// Quiz
export interface Quiz {
	id: string;
	title: string;
	description: string;
	decisiveQuestion: string;
	decisiveAnswer: string;
	sections: Section[];
	isPublic: boolean;
	publicationStatus: PublicationStatus;
	rejectionReason: string | null;
	/** Feedback from automated moderation when it sent the quiz back to draft. */
	moderationFeedback?: string | null;
	ownerId: string | null;
	/** Set only when the owner has a public profile (a username). */
	ownerUsername?: string | null;
	ownerDisplayName?: string | null;
	/** Publicly credited to Quizlas: no owner, or owned by an admin account. */
	isByQuizlas?: boolean;
	createdAt?: string | null;
	updatedAt?: string | null;
	coverImageUrl?: string | null;
	coverImageThumbUrl?: string | null;
	coverImageAuthor?: string | null;
	coverImageAuthorUrl?: string | null;
	regenerationsUsed?: number;
	regenerationCap?: number;
	ratingAverage?: number | null;
	ratingCount?: number;
	favoriteCount?: number;
	/** Set when this quiz is a remix and the original is still public. */
	originalQuizId?: string | null;
	originalQuizTitle?: string | null;
	remixCount?: number;
	style?: QuizStyle;
	/** Whether songs can be swapped for others from the quiz's source playlists. */
	canReplaceSongs?: boolean;
	/** Season slug the quiz was generated for, if any. */
	theme?: string | null;
	/** Extra AI instructions from the backoffice; only returned to admins. */
	generationGuidance?: string | null;
	kind?: QuizKind;
	/** The topic a trivia quiz was generated from. */
	topic?: string | null;
	/** A party started straight from a playlist: party mode only, never published. */
	isPartyOnly?: boolean;
}

// Google sign-in
export interface GoogleSignInConfig {
	enabled: boolean;
	clientId: string | null;
}

// Remix
export interface RemixQuizResponse {
	id: string;
}

// Public Quiz Summary (lightweight for landing page)
export interface PublicQuizSummary {
	id: string;
	title: string;
	description: string;
	sectionCount: number;
	questionCount: number;
	createdAt: string;
	creatorName: string;
	creatorUsername?: string | null;
	coverImageUrl?: string | null;
	coverImageThumbUrl?: string | null;
	coverImageAuthor?: string | null;
	coverImageAuthorUrl?: string | null;
	ratingAverage?: number | null;
	ratingCount?: number;
	favoriteCount?: number;
	kind?: QuizKind;
}

export interface PublicQuizzesResponse {
	items: PublicQuizSummary[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

export type PublicQuizSort = 'latest' | 'top_rated';

export interface GetPublicQuizzesParams {
	page?: number;
	pageSize?: number;
	search?: string;
	sort?: PublicQuizSort;
	/** Only this kind of quiz (e.g. 'Trivia' for /explore?kind=Trivia). */
	kind?: QuizKind;
}

export interface QuizRating {
	average: number | null;
	count: number;
	myStars: number | null;
}

export interface QuizFavorite {
	count: number;
	favorited: boolean;
}

export interface QuizVisibility {
	id: string;
	isPublic: boolean;
	publicationStatus: PublicationStatus;
}

export interface UpdateQuizVisibilityRequest {
	isPublic: boolean;
}

// Quiz submission/approval types
export interface QuizSubmission {
	id: string;
	publicationStatus: PublicationStatus;
}

export interface QuizApproval {
	id: string;
	publicationStatus: PublicationStatus;
	reviewedAt: string;
	reviewedById: string;
}

export interface QuizRejection {
	id: string;
	publicationStatus: PublicationStatus;
	rejectionReason: string;
	reviewedAt: string;
	reviewedById: string;
}

export interface RejectQuizRequest {
	reason: string;
}

// Pending approval quiz (for admin)
export interface PendingApprovalQuiz {
	id: string;
	title: string;
	description: string;
	sectionCount: number;
	questionCount: number;
	submittedAt: string;
	ownerId: string;
	ownerName: string;
	ownerEmail: string;
	coverImageThumbUrl?: string | null;
}

export interface PendingApprovalQuizzesResponse {
	items: PendingApprovalQuiz[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

/** Question style the AI writes for; Classic is the default. */
export type QuizStyle = 'Festive' | 'Classic' | 'Nerdy';

export interface GenerateQuizRequest {
	songIds?: string[];
	spotifyTrackIds?: string[];
	playlistUrl?: string;
	/** Up to 3 playlists; each becomes its own round. Takes precedence over playlistUrl. */
	playlistUrls?: string[];
	style?: QuizStyle;
	/** 'Short' (10), 'Medium' (15) or 'Long' (25); capped by the user's tier. */
	length?: 'Short' | 'Medium' | 'Long';
	/** Optional season slug (see $lib/seasons) that themes the questions and titles. */
	theme?: string;
}

export interface GenerateQuizResponse {
	identifier: string; // Job ID
}

export interface GenerateTriviaQuizRequest {
	topic: string;
	length?: 'Short' | 'Medium' | 'Long';
	/** Optional season slug, e.g. "julquiz". */
	theme?: string;
}

export interface GenerateTriviaQuizResponse {
	identifier: string;
	quizId: string | null;
}

export interface UpdateTriviaQuestionRequest {
	text: string;
	correctAnswer: string;
	wrongAnswers: string[];
}

// Party mode
export type PartyPrompt = 'Title' | 'Artist';

/**
 * Start a party: from a playlist when `playlistUrl` is set, otherwise random songs from the whole
 * library, optionally from one decade (e.g. 1980).
 */
export interface CreatePartyRequest {
	playlistUrl?: string;
	decade?: number | null;
	length?: 'Short' | 'Medium' | 'Long';
}

export interface CreatedParty {
	quizId: string;
	songCount: number;
	/** True when a recent party from the same playlist was reused. */
	reused: boolean;
}

/** How many library songs a party can pick from: all songs, and the decades with enough songs. */
export interface PartyDecades {
	allCount: number;
	decades: { decade: number; count: number }[];
}

/** A party prepared for solo replay (multiple choice). */
export interface PartyRound {
	quizId: string;
	title: string;
	questions: PartyRoundQuestion[];
}

export interface PartyRoundQuestion {
	questionId: string;
	sectionTitle: string;
	sectionIndex: number;
	prompt: PartyPrompt;
	options: string[];
	correctIndex: number;
	songTitle: string;
	artist: string;
	previewUrl: string | null;
	spotifyId: string | null;
}

export interface PendingQuiz {
	quizId: string;
	ownerId: string;
	startedAt: string;
	phase: 'Queued' | 'ProcessingSongs' | 'GeneratingQuiz' | 'Completed' | 'Failed';
}

// Admin types
export interface AdminGrantCreditRequest {
	userId: string;
}

export interface AdminGrantCreditResponse {
	creditId: string;
	userId: string;
	expiresAt: string;
	source: string;
}

// Credit adjustment mode
export type CreditAdjustmentMode = 'Set' | 'Adjust';

export interface AdminAdjustCreditsRequest {
	userId: string;
	amount: number;
	mode: CreditAdjustmentMode;
}

export interface AdminAdjustCreditsResponse {
	userId: string;
	previousBalance: number;
	newBalance: number;
	creditsAdded: number;
	creditsRemoved: number;
}

export interface AdminChangeUserRoleRequest {
	role: UserRole;
}

export interface AdminChangeUserRoleResponse {
	userId: string;
	email: string;
	previousRole: UserRole;
	newRole: UserRole;
}

export interface AdminUserSummary {
	id: string;
	email: string;
	firstName: string;
	lastName: string;
	role: UserRole;
	creditsAvailable: number;
}

export interface UpdateQuizRequest {
	title: string;
	description: string;
	decisiveQuestion: string;
	decisiveAnswer: string;
}

// Admin Quiz Summary (all quizzes listing)
export interface AdminQuizSummary {
	id: string;
	title: string;
	description: string;
	publicationStatus: PublicationStatus;
	ownerId: string | null;
	ownerName: string;
	ownerEmail: string;
	sectionCount: number;
	questionCount: number;
	createdAt: string;
	coverImageThumbUrl?: string | null;
	coverImageUrl?: string | null;
	ownerDisplayName?: string | null;
	songCount?: number;
	plays?: number;
	averageRating?: number | null;
	ratingCount?: number;
	openReports?: number;
	quizStyle?: string | null;
}

export interface AllQuizzesResponse {
	items: AdminQuizSummary[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

export interface GetAllQuizzesParams {
	page?: number;
	pageSize?: number;
	search?: string;
	status?: PublicationStatus;
	sort?: 'createdOnUtc' | 'title' | 'plays' | 'rating';
	dir?: 'asc' | 'desc';
}

// Cover Image (regeneration result)
export interface CoverImageDto {
	quizId: string;
	coverImageUrl?: string | null;
	coverImageThumbUrl?: string | null;
	coverImageAuthor?: string | null;
	coverImageAuthorUrl?: string | null;
}

// Credits
export interface CreditInfo {
	id: string;
	expiresAt: string;
	source: string;
	grantedAt: string;
}

export interface UserCreditsResponse {
	available: number;
	credits: CreditInfo[];
	canGenerate: boolean;
	maxSongs: number;
	nextGenerationAllowedAt: string | null;
}

// Payments
export interface CreditPackage {
	id: string;
	name: string;
	credits: number;
	priceInCents: number;
	currency: string;
	description: string | null;
	isBestValue: boolean;
}

export interface CreditPackagesResponse {
	packages: CreditPackage[];
	publishableKey: string;
}

export interface CheckoutSessionResponse {
	sessionId: string;
	url: string;
}

// Contact
export interface ContactRequest {
	email: string;
	message: string;
	website?: string; // Honeypot field
}

// Contact Message (Admin)
export interface ContactMessage {
	id: string;
	/** Empty for anonymous feedback. */
	email: string;
	message: string;
	kind: 'Contact' | 'Feedback';
	/** Feedback only: 1 (🙁) to 4 (😍). */
	rating?: number | null;
	/** Feedback only: the page it was sent from. */
	pagePath?: string | null;
	/** Feedback only. */
	deviceKind?: 'mobile' | 'desktop' | null;
	isRead: boolean;
	created: string;
	readAt: string | null;
}

export interface ContactMessagesResponse {
	items: ContactMessage[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

export interface UnreadContactMessagesCountResponse {
	count: number;
}

// API Error
export interface ApiError {
	code: string;
	message: string;
}

// Result wrapper for API calls
export type Result<T> =
	| { success: true; data: T }
	| { success: false; error: ApiError };
