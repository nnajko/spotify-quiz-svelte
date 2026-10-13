const DEFAULT_REDIRECT = '/dashboard';

/**
 * Returns a safe in-app path from a `redirectTo` query value. Only same-origin relative
 * paths are allowed ("/x", not "//evil.com" or "https://…"), so the login flow can't be
 * used as an open redirect.
 */
export function safeRedirect(value: string | null | undefined, fallback = DEFAULT_REDIRECT): string {
	if (!value) return fallback;
	if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
	// Reject control characters and backslashes that some browsers normalise to "/".
	// eslint-disable-next-line no-control-regex
	if (/[\u0000-\u001f\\]/.test(value)) return fallback;
	return value;
}

/** Builds a login URL that returns the user to `path` (defaults to the current page). */
export function loginUrl(path?: string): string {
	const target = path ?? (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '');
	const safe = safeRedirect(target, '');
	return safe && safe !== '/login' ? `/login?redirectTo=${encodeURIComponent(safe)}` : '/login';
}

/** Same as loginUrl but for the register page. */
export function registerUrl(path?: string): string {
	return loginUrl(path).replace('/login', '/register');
}

const PENDING_EMAIL_KEY = 'quizlas_pending_verification_email';

/** Remembers the email of a just-registered account so the login form can be prefilled after verification. */
export function rememberPendingEmail(email: string): void {
	try {
		localStorage.setItem(PENDING_EMAIL_KEY, email);
	} catch {
		// storage unavailable - prefilling is a convenience only
	}
}

/** Returns and clears the remembered email, if any. */
export function takePendingEmail(): string | null {
	try {
		const email = localStorage.getItem(PENDING_EMAIL_KEY);
		localStorage.removeItem(PENDING_EMAIL_KEY);
		return email;
	} catch {
		return null;
	}
}
