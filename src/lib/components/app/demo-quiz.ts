/** One question of the landing-page demo, trimmed server-side from a published quiz. */
export interface DemoQuestion {
	question: string;
	answer: string;
	artist: string;
	title: string;
	previewUrl: string | null;
	spotifyTrackId: string;
}

/** The landing-page demo: a few questions of a real published quiz, playable without an account. */
export interface DemoQuizData {
	id: string;
	title: string;
	/** Questions in the full quiz, for the "play the whole quiz" link. */
	questionCount: number;
	questions: DemoQuestion[];
}
