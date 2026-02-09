import { get } from 'svelte/store';
import { t } from '$lib/i18n';
import type { ApiError } from '$lib/types/api';

/**
 * Translates an API error using the current i18n locale.
 *
 * Looks up the error code in the `apiErrors` section of the translation files.
 * Falls back to the raw English `error.message` if no translation key is found
 * (e.g., for new error codes not yet added to the translation files).
 *
 * For `Validation.Failed` errors, the backend sends a detail string with
 * field-specific messages. These are returned as-is since they are typically
 * a fallback (client-side validation handles the primary UX).
 */
export function translateError(error: ApiError): string {
	const $t = get(t);
	const key = `apiErrors.${error.code}`;
	const translated = $t(key);

	// svelte-i18n returns the key itself when no translation is found
	if (translated !== key) {
		return translated;
	}

	// Fallback to the raw message from the backend
	return error.message;
}
