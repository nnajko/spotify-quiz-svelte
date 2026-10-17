import { Circle, Diamond, Square, Triangle } from '@lucide/svelte';

/** Letter, colour and shape for option A–D. The same everywhere: TV, phones and solo play. */
export const MC_OPTIONS = [
	{ letter: 'A', shape: Triangle, bg: 'bg-mc-a', border: 'border-mc-a', text: 'text-mc-a' },
	{ letter: 'B', shape: Diamond, bg: 'bg-mc-b', border: 'border-mc-b', text: 'text-mc-b' },
	{ letter: 'C', shape: Circle, bg: 'bg-mc-c', border: 'border-mc-c', text: 'text-mc-c' },
	{ letter: 'D', shape: Square, bg: 'bg-mc-d', border: 'border-mc-d', text: 'text-mc-d' }
] as const;

/**
 * Countdown for a trivia question; the full speed bonus is earned in the first seconds. Must match
 * the server's LiveGame.ChoiceAnswerWindow, which closes the question. Live views also send the
 * window (answerWindowSeconds), which wins over these defaults.
 */
export const MC_ANSWER_SECONDS = 20;

/** A party question stays open as long as its 30-second clip (server: LiveGame.PartyAnswerWindow). */
export const PARTY_ANSWER_SECONDS = 30;

/** Length of the 3-2-1 countdown before the first question (server: LiveGame.StartCountdown). */
export const START_COUNTDOWN_SECONDS = 3;
