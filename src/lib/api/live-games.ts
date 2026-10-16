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
