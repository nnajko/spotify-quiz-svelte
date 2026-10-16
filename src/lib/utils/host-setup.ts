/**
 * The host's last setup (mode, teams, extras), remembered per browser so a returning host starts
 * with the same choices. Only convenience: everything works without it.
 */
export interface HostSetup {
	mode: 'single' | 'phone';
	teamMode: boolean;
	teamNames: string[];
	guessYear: boolean;
	speedBonus: boolean;
	doubleFinal: boolean;
}

const KEY = 'quizlas_host_setup';

export function readHostSetup(): HostSetup | null {
	try {
		const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
		if (!raw) return null;
		const value = JSON.parse(raw) as Partial<HostSetup>;
		if (value.mode !== 'single' && value.mode !== 'phone') return null;
		const names = Array.isArray(value.teamNames)
			? value.teamNames.filter((n): n is string => typeof n === 'string').map((n) => n.slice(0, 24)).slice(0, 8)
			: [];
		return {
			mode: value.mode,
			teamMode: value.teamMode === true,
			teamNames: names,
			guessYear: value.guessYear !== false,
			speedBonus: value.speedBonus !== false,
			doubleFinal: value.doubleFinal !== false
		};
	} catch {
		return null;
	}
}

export function writeHostSetup(setup: HostSetup): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(setup));
	} catch {
		// Storage blocked: the setup just isn't remembered
	}
}
