import { api } from './client';
import type { Result } from '$lib/types/api';
import type { LiveGamePhase } from '$lib/types/live-game';

/** One of the signed-in host's unfinished live games ("Pågående spel"). */
export interface MyLiveGame {
	code: string;
	quizId: string;
	quizTitle: string;
	phase: LiveGamePhase;
	playerCount: number;
	lastActivityAt: string;
	tvPaired: boolean;
}

export interface LiveGameHostAccess {
	code: string;
	quizId: string;
	hostKey: string;
}

/** The host's unfinished games on any device, most recently used first. */
export async function getMyLiveGames(): Promise<Result<MyLiveGame[]>> {
	return api.get<MyLiveGame[]>('/api/live-games/mine');
}

/** The host key of one of your own games, so this device can take it over. */
export async function getLiveGameHostAccess(code: string): Promise<Result<LiveGameHostAccess>> {
	return api.post<LiveGameHostAccess>(`/api/live-games/${encodeURIComponent(code)}/host-key`, {});
}

/** Ends one of your own games; players see the final results. */
export async function endMyLiveGame(code: string): Promise<Result<void>> {
	return api.post<void>(`/api/live-games/${encodeURIComponent(code)}/end`, {});
}
