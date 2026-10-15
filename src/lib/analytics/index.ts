export {
	initGA,
	trackPageView,
	trackEvent,
	trackFunnel,
	trackLogin,
	trackSignUp,
	trackSearch,
	trackBeginCheckout,
	trackPurchase,
	trackQuizStart,
	trackQuizComplete,
	trackQuizCreate,
	trackSpotifyConnect,
	trackContactFormSubmit,
	getConsentStatus,
	setConsentStatus,
	hasConsent,
	openCookieSettings,
	revokeAnalytics,
	OPEN_COOKIE_SETTINGS_EVENT
} from './gtag';
export type { FunnelStep } from './gtag';
export { captureSignupSource, signupSourceParams, type SignupSource } from './signup-source';
