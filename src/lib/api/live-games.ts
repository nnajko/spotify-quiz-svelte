import { api } from './client';
import type { Result } from '$lib/types/api';
import type { CreatedLiveGame, LiveGameExtras, LiveGameInfo } from '$lib/types/live-game';

/**
 * Creates a phone-multiplayer game (requires login). The quiz decides how it's played: classic,
 * party (parties) or trivia.
 */
export async function createLiveGame(quizId: string, teams: string[], extras?: LiveGameExtras): Promise<Result<CreatedLiveGame>> {
	return api.post<CreatedLiveGame>('/api/live-games', { quizId, teams, ...extras });
}

/** Public lookup used by the join page to validate a code. */
export async function getLiveGameInfo(code: string): Promise<Result<LiveGameInfo>> {
	return api.get<LiveGameInfo>(`/api/live-games/${encodeURIComponent(code)}`, { requiresAuth: false });
}

/**
 * "Kör igen": plays the next round on the same game (same code, players, teams and TV) with
 * this quiz. Only the host who created the game; the game must have finished.
 */
export async function startNextRound(code: string, hostKey: string, quizId: string): Promise<Result<void>> {
	return api.post<void>(`/api/live-games/${encodeURIComponent(code)}/next-round`, { hostKey, quizId });
}
