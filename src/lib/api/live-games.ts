import { api } from './client';
import type { Result } from '$lib/types/api';
import type { CreatedLiveGame, LiveGameExtras, LiveGameInfo, LiveGameMode } from '$lib/types/live-game';

/**
 * Creates a phone-multiplayer game (requires login). `mode` is Classic or Party for music quizzes;
 * trivia quizzes are always played as trivia and party-only quizzes as party.
 */
export async function createLiveGame(
	quizId: string,
	teams: string[],
	extras?: LiveGameExtras,
	mode: LiveGameMode = 'Classic'
): Promise<Result<CreatedLiveGame>> {
	return api.post<CreatedLiveGame>('/api/live-games', { quizId, teams, ...extras, mode });
}

/** Public lookup used by the join page to validate a code. */
export async function getLiveGameInfo(code: string): Promise<Result<LiveGameInfo>> {
	return api.get<LiveGameInfo>(`/api/live-games/${encodeURIComponent(code)}`, { requiresAuth: false });
}
