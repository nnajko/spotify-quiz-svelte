/**
 * Centralized date/time formatting utilities.
 * Uses Intl.DateTimeFormat for proper localization.
 *
 * Swedish (sv): 24-hour time, day-first dates
 * English (en): 12-hour time with AM/PM, month-first dates
 */

type DateInput = Date | string | number;

/**
 * Converts various date inputs to a Date object.
 */
function toDate(date: DateInput): Date {
	if (date instanceof Date) {
		return date;
	}
	return new Date(date);
}

/**
 * Format time only.
 *
 * @example
 * formatTime('2026-02-05T14:30:00', 'sv') // "14:30"
 * formatTime('2026-02-05T14:30:00', 'en') // "2:30 PM"
 */
export function formatTime(date: DateInput, locale: string = 'sv'): string {
	const d = toDate(date);
	return new Intl.DateTimeFormat(locale, {
		hour: '2-digit',
		minute: '2-digit',
		hour12: locale !== 'sv'
	}).format(d);
}

/**
 * Format date only (medium format).
 *
 * @example
 * formatDate('2026-02-05', 'sv') // "5 feb 2026"
 * formatDate('2026-02-05', 'en') // "Feb 5, 2026"
 */
export function formatDate(date: DateInput, locale: string = 'sv'): string {
	const d = toDate(date);
	return new Intl.DateTimeFormat(locale, {
		year: 'numeric',
		month: 'short',
		day: 'numeric'
	}).format(d);
}

/**
 * Format date in short form (without year).
 *
 * @example
 * formatDateShort('2026-02-05', 'sv') // "5 feb"
 * formatDateShort('2026-02-05', 'en') // "Feb 5"
 */
export function formatDateShort(date: DateInput, locale: string = 'sv'): string {
	const d = toDate(date);
	return new Intl.DateTimeFormat(locale, {
		month: 'short',
		day: 'numeric'
	}).format(d);
}

/**
 * Format date and time together.
 *
 * @example
 * formatDateTime('2026-02-05T14:30:00', 'sv') // "5 feb 2026 14:30"
 * formatDateTime('2026-02-05T14:30:00', 'en') // "Feb 5, 2026, 2:30 PM"
 */
export function formatDateTime(date: DateInput, locale: string = 'sv'): string {
	const d = toDate(date);
	return new Intl.DateTimeFormat(locale, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hour12: locale !== 'sv'
	}).format(d);
}

/**
 * Format date in long form.
 *
 * @example
 * formatDateLong('2026-02-05', 'sv') // "5 februari 2026"
 * formatDateLong('2026-02-05', 'en') // "February 5, 2026"
 */
export function formatDateLong(date: DateInput, locale: string = 'sv'): string {
	const d = toDate(date);
	return new Intl.DateTimeFormat(locale, {
		year: 'numeric',
		month: 'long',
		day: 'numeric'
	}).format(d);
}

// Re-export formatRelativeTime from relative-time.ts for convenience
export { formatRelativeTime } from './relative-time';
