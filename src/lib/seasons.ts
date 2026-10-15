import type { Component } from 'svelte';
import { Flower2, GraduationCap, MicVocal, PartyPopper, TreePine } from '@lucide/svelte';

/**
 * Seasonal themes (julquiz, midsommarquiz …). Each has an evergreen public page at /<slug>, a
 * curated quiz list managed in the backoffice, and an AI theme used when creating a quiz from
 * the page. The backend keeps the same slugs in SeasonCatalog. Texts live under
 * `seasons.<slug>` in the i18n files.
 */
export const SEASON_SLUGS = [
	'julquiz',
	'nyarsquiz',
	'melodifestivalen-quiz',
	'midsommarquiz',
	'studentquiz'
] as const;

export type SeasonSlug = (typeof SEASON_SLUGS)[number];

/** Month (1–12) and day of month, in Swedish time. */
export type MonthDay = readonly [month: number, day: number];

export interface Season {
	slug: SeasonSlug;
	icon: Component;
	/** When the season is promoted on the landing page, explore and the menu (inclusive). */
	start: MonthDay;
	end: MonthDay;
	/** Style preselected when creating a quiz from the season page. */
	style: 'Festive' | 'Classic' | 'Nerdy';
	/** Number of FAQ entries under seasons.<slug>.faq. */
	faqCount: number;
}

export const SEASONS: readonly Season[] = [
	{ slug: 'julquiz', icon: TreePine, start: [11, 1], end: [12, 31], style: 'Festive', faqCount: 4 },
	{ slug: 'nyarsquiz', icon: PartyPopper, start: [12, 20], end: [1, 6], style: 'Festive', faqCount: 4 },
	{ slug: 'melodifestivalen-quiz', icon: MicVocal, start: [1, 15], end: [3, 15], style: 'Festive', faqCount: 4 },
	{ slug: 'studentquiz', icon: GraduationCap, start: [5, 15], end: [6, 20], style: 'Festive', faqCount: 4 },
	{ slug: 'midsommarquiz', icon: Flower2, start: [6, 1], end: [6, 30], style: 'Festive', faqCount: 4 }
];

export function isSeasonSlug(value: string | null | undefined): value is SeasonSlug {
	return value != null && (SEASON_SLUGS as readonly string[]).includes(value);
}

export function getSeason(slug: string | null | undefined): Season | null {
	return SEASONS.find((s) => s.slug === slug) ?? null;
}

const stockholmParts = new Intl.DateTimeFormat('en-GB', {
	timeZone: 'Europe/Stockholm',
	year: 'numeric',
	month: 'numeric',
	day: 'numeric'
});

/** Year, month and day of the given instant in Swedish time. */
export function stockholmDate(date: Date): { year: number; month: number; day: number } {
	const parts = stockholmParts.formatToParts(date);
	const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
	return { year: get('year'), month: get('month'), day: get('day') };
}

const toNumber = ([month, day]: MonthDay) => month * 100 + day;

/** Whether the season's promotion window covers the given date; windows may wrap the new year. */
export function isSeasonActive(season: Season, date: Date = new Date()): boolean {
	const { month, day } = stockholmDate(date);
	const today = month * 100 + day;
	const start = toNumber(season.start);
	const end = toNumber(season.end);
	return start <= end ? today >= start && today <= end : today >= start || today <= end;
}

/** Seasons being promoted on the given date, in calendar order. */
export function activeSeasons(date: Date = new Date()): Season[] {
	return SEASONS.filter((s) => isSeasonActive(s, date));
}

/**
 * The year a season's current or next window belongs to, for headings like "Julquiz 2026".
 * A window that wraps the new year counts as the year it starts in.
 */
export function seasonYear(season: Season, date: Date = new Date()): number {
	const { year, month, day } = stockholmDate(date);
	const today = month * 100 + day;
	const start = toNumber(season.start);
	const end = toNumber(season.end);
	if (start <= end) return today > end ? year + 1 : year;
	// Wrapping window (e.g. 20 Dec–6 Jan): early January belongs to last year's window.
	return today <= end ? year - 1 : year;
}

/** Days until the season's next window opens (0 while it is active). */
export function daysUntilSeason(season: Season, date: Date = new Date()): number {
	if (isSeasonActive(season, date)) return 0;
	const { year, month, day } = stockholmDate(date);
	const today = Date.UTC(year, month - 1, day);
	let next = Date.UTC(year, season.start[0] - 1, season.start[1]);
	if (next < today) next = Date.UTC(year + 1, season.start[0] - 1, season.start[1]);
	return Math.round((next - today) / 86_400_000);
}
