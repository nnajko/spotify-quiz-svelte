import type { LiveGameExtras } from '$lib/types/live-game';

/** i18n keys for the extras that are switched on, in display order ("I kväll: …"). */
export function activeExtraKeys(
	extras: LiveGameExtras | null | undefined,
	options: { phones?: boolean; hasFinal?: boolean } = {}
): string[] {
	if (!extras) return [];
	const keys: string[] = [];
	if (extras.guessYear) keys.push('extras.guessYear.label');
	if (extras.speedBonus && options.phones !== false) keys.push('extras.speedBonus.label');
	if (extras.doubleFinal && options.hasFinal !== false) keys.push('extras.doubleFinal.label');
	return keys;
}
