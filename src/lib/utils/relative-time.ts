/**
 * Format a date as relative time (e.g., "Just now", "Yesterday", "2 weeks ago")
 * Uses Intl.RelativeTimeFormat for proper localization
 *
 * @param dateString - ISO date string
 * @param locale - Locale for formatting ('en', 'sv', etc.)
 * @returns Localized relative time string
 */
export function formatRelativeTime(dateString: string, locale: string = 'en'): string {
	const date = new Date(dateString);
	const now = new Date();
	const diffMs = now.getTime() - date.getTime();
	const diffSeconds = Math.floor(diffMs / 1000);
	const diffMinutes = Math.floor(diffSeconds / 60);
	const diffHours = Math.floor(diffMinutes / 60);
	const diffDays = Math.floor(diffHours / 24);
	const diffWeeks = Math.floor(diffDays / 7);
	const diffMonths = Math.floor(diffDays / 30);
	const diffYears = Math.floor(diffDays / 365);

	const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

	if (diffSeconds < 60) return rtf.format(0, 'second'); // "now" / "just now"
	if (diffMinutes < 60) return rtf.format(-diffMinutes, 'minute');
	if (diffHours < 24) return rtf.format(-diffHours, 'hour');
	if (diffDays < 7) return rtf.format(-diffDays, 'day');
	if (diffWeeks < 4) return rtf.format(-diffWeeks, 'week');
	if (diffMonths < 12) return rtf.format(-diffMonths, 'month');
	return rtf.format(-diffYears, 'year');
}
