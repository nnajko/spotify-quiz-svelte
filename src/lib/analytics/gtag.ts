import { env } from '$env/dynamic/public';

// Consent state stored in localStorage
const CONSENT_KEY = 'cookie_consent';

type ConsentStatus = 'accepted' | 'declined' | null;

// Extend window with gtag types
declare global {
	interface Window {
		dataLayer: Array<unknown>;
		gtag: (...args: unknown[]) => void;
	}
}

let initialized = false;

/**
 * Get the current cookie consent status from localStorage.
 */
export function getConsentStatus(): ConsentStatus {
	if (typeof window === 'undefined') return null;
	const value = localStorage.getItem(CONSENT_KEY);
	if (value === 'accepted' || value === 'declined') return value;
	return null;
}

/**
 * Set the cookie consent status in localStorage.
 */
export function setConsentStatus(status: 'accepted' | 'declined'): void {
	if (typeof window === 'undefined') return;
	localStorage.setItem(CONSENT_KEY, status);
}

/** Event that reopens the cookie banner, e.g. from the "Cookie settings" footer link. */
export const OPEN_COOKIE_SETTINGS_EVENT = 'quizlas:open-cookie-settings';

export function openCookieSettings(): void {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}

/**
 * Withdraw analytics consent: stop GA for this page view and delete its cookies.
 * Withdrawing must be as easy as giving consent (GDPR art. 7.3).
 */
export function revokeAnalytics(): void {
	if (typeof window === 'undefined') return;
	const measurementId = getMeasurementId();
	if (measurementId) {
		(window as unknown as Record<string, unknown>)[`ga-disable-${measurementId}`] = true;
	}
	if (typeof window.gtag === 'function') {
		window.gtag('consent', 'update', { analytics_storage: 'denied' });
	}

	// GA sets _ga and _ga_<id> on the registrable domain; try both the host and parent domains.
	const hostParts = window.location.hostname.split('.');
	const domains = hostParts.map((_, i) => hostParts.slice(i).join('.')).filter((d) => d.includes('.'));
	for (const cookie of document.cookie.split(';')) {
		const name = cookie.split('=')[0].trim();
		if (name !== '_ga' && !name.startsWith('_ga_')) continue;
		document.cookie = `${name}=; Max-Age=0; path=/`;
		for (const domain of domains) {
			document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domain}`;
		}
	}
}

/**
 * Check if analytics consent has been given.
 */
export function hasConsent(): boolean {
	return getConsentStatus() === 'accepted';
}

/**
 * Get the GA4 Measurement ID from environment variables.
 */
function getMeasurementId(): string | undefined {
	return env.PUBLIC_GA_MEASUREMENT_ID;
}

/**
 * Dynamically load the gtag.js script and initialize GA4.
 * Only call this after the user has given consent.
 */
export function initGA(): void {
	if (typeof window === 'undefined') return;
	if (initialized) return;
	if (!hasConsent()) return;

	const measurementId = getMeasurementId();
	if (!measurementId) return;

	// Initialize dataLayer
	window.dataLayer = window.dataLayer || [];
	window.gtag = function gtag() {
		// eslint-disable-next-line prefer-rest-params
		window.dataLayer.push(arguments);
	};

	// Set default consent to granted (user already accepted)
	window.gtag('consent', 'default', {
		analytics_storage: 'granted'
	});

	window.gtag('js', new Date());
	// GA would otherwise report the full address bar, which can hold secrets (?token= on password
	// reset and email verification, /remote/{token}) or personal data (?email=).
	window.gtag('set', safePageFields(window.location.pathname));
	window.gtag('config', measurementId, {
		send_page_view: false // We'll send page views manually via SvelteKit navigation
	});

	// Load the gtag.js script
	const script = document.createElement('script');
	script.async = true;
	script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
	document.head.appendChild(script);

	initialized = true;
}

/**
 * Send a page_view event to GA4.
 * Called on each SvelteKit client-side navigation.
 */
export function trackPageView(url: string): void {
	if (!initialized || !hasConsent()) return;

	const measurementId = getMeasurementId();
	if (!measurementId) return;

	const fields = safePageFields(url);
	window.gtag('set', fields);
	window.gtag('config', measurementId, {
		page_path: fields.page_path
	});
}

/** Path segments that are credentials or join codes, replaced before anything is sent to GA. */
const SECRET_PATH_SEGMENTS: [RegExp, string][] = [
	[/^\/remote\/[^/]+/, '/remote/[token]'],
	[/^\/tv\/pair\/[^/]+/, '/tv/pair/[code]'],
	[/^\/join\/[^/]+/, '/join/[code]']
];

/** Query parameters worth keeping for campaign attribution; everything else is dropped. */
const KEPT_QUERY_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref'];

/**
 * page_location/page_path/page_referrer without secrets: credential path segments are masked,
 * the query string is reduced to campaign parameters, and the referrer is reduced to its origin.
 */
export function safePageFields(pathname: string): { page_path: string; page_location: string; page_referrer: string } {
	let path = pathname.split('?')[0].split('#')[0];
	for (const [pattern, replacement] of SECRET_PATH_SEGMENTS) path = path.replace(pattern, replacement);

	const kept = new URLSearchParams();
	for (const key of KEPT_QUERY_PARAMS) {
		const value = new URLSearchParams(window.location.search).get(key);
		if (value) kept.set(key, value.slice(0, 100));
	}
	const query = kept.toString();

	let referrer = '';
	try {
		referrer = document.referrer ? new URL(document.referrer).origin : '';
	} catch {
		referrer = '';
	}

	return {
		page_path: path,
		page_location: `${window.location.origin}${path}${query ? `?${query}` : ''}`,
		page_referrer: referrer
	};
}

/**
 * Send a custom event to GA4.
 */
export function trackEvent(
	eventName: string,
	params?: Record<string, string | number | boolean>
): void {
	// A page's onMount runs before CookieConsent's (it renders after the page), so start GA here
	// when consent was already given – otherwise events from a first page load are dropped.
	if (!initialized) initGA();
	if (!initialized || !hasConsent()) return;

	window.gtag('event', eventName, params);
}

// ──────────────────────────────────────────────
// Standard GA4 event helpers
// ──────────────────────────────────────────────

/**
 * Track a successful login.
 */
/**
 * Steps of the main conversion funnel, sent as one GA4 event ("funnel_step") so the whole
 * journey can be shown as a single funnel exploration in Google Analytics.
 */
export type FunnelStep =
	| 'landing_view'
	| 'demo_start'
	| 'demo_complete'
	| 'signup_start'
	| 'signup_complete'
	| 'email_verified'
	| 'create_start'
	| 'quiz_generated'
	| 'next_step_view'
	| 'play_solo'
	| 'host_start'
	| 'share'
	| 'guest_end_view'
	| 'guest_cta_click'
	| 'guest_share'
	| 'play_now'
	| 'play_wizard'
	| 'play_pick'
	| 'play_create_cta'
	| 'create_hub_pick'
	| 'party_start'
	| 'party_choice'
	| 'trivia_create';

export function trackFunnel(step: FunnelStep, params?: Record<string, string | number | boolean>): void {
	trackEvent('funnel_step', { step, ...params });
}

export function trackLogin(method = 'email'): void {
	trackEvent('login', { method });
}

/**
 * Track a successful sign-up / registration.
 */
export function trackSignUp(method = 'email'): void {
	trackEvent('sign_up', { method });
}

/**
 * Track a search query.
 */
export function trackSearch(searchTerm: string): void {
	trackEvent('search', { search_term: searchTerm });
}

/**
 * Track the beginning of a checkout flow.
 */
export function trackBeginCheckout(
	value?: number,
	currency = 'SEK',
	itemName?: string
): void {
	trackEvent('begin_checkout', {
		currency,
		...(value != null && { value }),
		...(itemName && { item_name: itemName })
	});
}

/**
 * Track a completed purchase.
 */
export function trackPurchase(
	value?: number,
	currency = 'SEK'
): void {
	trackEvent('purchase', {
		currency,
		...(value != null && { value })
	});
}

// ──────────────────────────────────────────────
// Custom Quizlas event helpers
// ──────────────────────────────────────────────

/**
 * Track when a user starts playing or hosting a quiz.
 */
export function trackQuizStart(quizId: string, mode: 'solo' | 'host'): void {
	trackEvent('quiz_start', { quiz_id: quizId, mode });
}

/**
 * Track when a user completes a quiz.
 */
export function trackQuizComplete(
	quizId: string,
	mode: 'solo' | 'host',
	score?: number
): void {
	trackEvent('quiz_complete', {
		quiz_id: quizId,
		mode,
		...(score != null && { score })
	});
}

/**
 * Track when a user creates/generates a new quiz.
 */
export function trackQuizCreate(songCount: number): void {
	trackEvent('quiz_create', { song_count: songCount });
}

/**
 * Track when a user connects their Spotify account.
 */
export function trackSpotifyConnect(): void {
	trackEvent('spotify_connect');
}

/**
 * Track when a user submits the contact form.
 */
export function trackContactFormSubmit(): void {
	trackEvent('contact_form_submit');
}
