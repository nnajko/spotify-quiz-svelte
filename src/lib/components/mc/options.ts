import { Circle, Diamond, Square, Triangle } from '@lucide/svelte';

/** Letter, colour and shape for option A–D. The same everywhere: TV, phones and solo play. */
export const MC_OPTIONS = [
	{ letter: 'A', shape: Triangle, bg: 'bg-mc-a', border: 'border-mc-a', text: 'text-mc-a' },
	{ letter: 'B', shape: Diamond, bg: 'bg-mc-b', border: 'border-mc-b', text: 'text-mc-b' },
	{ letter: 'C', shape: Circle, bg: 'bg-mc-c', border: 'border-mc-c', text: 'text-mc-c' },
	{ letter: 'D', shape: Square, bg: 'bg-mc-d', border: 'border-mc-d', text: 'text-mc-d' }
] as const;

/** Countdown shown for a multiple-choice question; the full speed bonus is earned in the first seconds. */
export const MC_ANSWER_SECONDS = 20;
