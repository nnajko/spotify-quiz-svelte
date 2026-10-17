/**
 * Where a sign-up came from (e.g. /register?ref=live from a quiz-night guest). Kept in
 * sessionStorage so it survives the Google sign-in round trip. Only known values are kept.
 */
const SIGNUP_SOURCES = ['live', 'demo', 'daily', 'share', 'solo', 'play'] as const;
export type SignupSource = (typeof SIGNUP_SOURCES)[number];

const STORAGE_KEY = 'signup_source';

function isSignupSource(value: string | null): value is SignupSource {
	return value !== null && (SIGNUP_SOURCES as readonly string[]).includes(value);
}

/** Stores a valid `ref` and returns the source to attribute (the new one or one stored earlier). */
export function captureSignupSource(ref: string | null): SignupSource | null {
	try {
		if (isSignupSource(ref)) {
			sessionStorage.setItem(STORAGE_KEY, ref);
			return ref;
		}
		const stored = sessionStorage.getItem(STORAGE_KEY);
		return isSignupSource(stored) ? stored : null;
	} catch {
		// Storage blocked (private mode) - fall back to this page's ref only
		return isSignupSource(ref) ? ref : null;
	}
}

/** Funnel params for a sign-up event: `{ source }` when known, otherwise nothing. */
export function signupSourceParams(source: SignupSource | null): Record<string, string> {
	return source ? { source } : {};
}
