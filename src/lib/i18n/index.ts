import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';
import { init, register, addMessages, locale, t, waitLocale } from 'svelte-i18n';
import sv from './sv.json';

// Check if language switching is enabled via environment variable
// When disabled (default), the app defaults to Swedish and hides the language switcher
export const enableLanguageSwitcher = env.PUBLIC_ENABLE_LANGUAGE_SWITCHER === 'true';

// Swedish is always the server-rendered default so crawlers index Swedish content that matches
// <html lang="sv">, og:locale and the FAQ JSON-LD. With the switcher enabled, English is applied
// on the client from the visitor's stored choice or browser language.
const defaultLocale = 'sv';

// Load Swedish synchronously so SSR renders real content (not "Loading...")
addMessages('sv', sv);

// Only load English when language switching is enabled
if (enableLanguageSwitcher) {
	register('en', () => import('./en.json'));
}

// Initialize i18n
init({
	fallbackLocale: defaultLocale,
	initialLocale: browser ? getInitialLocale() : defaultLocale
});

// Get initial locale from localStorage or browser preference
function getInitialLocale(): string {
	// If language switching is disabled, always return Swedish
	if (!enableLanguageSwitcher) {
		return 'sv';
	}

	// Check localStorage first
	const stored = localStorage.getItem('locale');
	if (stored && ['en', 'sv'].includes(stored)) {
		return stored;
	}

	// Check browser preference
	const browserLang = navigator.language.split('-')[0];
	if (['en', 'sv'].includes(browserLang)) {
		return browserLang;
	}

	return defaultLocale;
}

// Set locale and persist to localStorage
function setLocale(newLocale: string) {
	if (['en', 'sv'].includes(newLocale)) {
		locale.set(newLocale);
		if (browser) {
			localStorage.setItem('locale', newLocale);
		}
	}
}

// Get current locale
function getLocale(): string {
	let current: string = defaultLocale;
	locale.subscribe((value) => {
		current = value ?? defaultLocale;
	})();
	return current;
}

export { locale, t, waitLocale, setLocale, getLocale };
