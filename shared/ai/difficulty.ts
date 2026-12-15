import type { AiDifficulty } from '../types';

/** Pick a value per difficulty. */
export const byDifficulty = <T>(d: AiDifficulty, easy: T, medium: T, hard: T): T => (d === 'easy' ? easy : d === 'medium' ? medium : hard);

/** Thinking time for turn-based games (ms): long enough to read, short enough for mobile. */
export const turnDelay = (d: AiDifficulty, random: () => number) => byDifficulty(d, 550, 700, 800) + random() * 350;

/** Search budget for minimax-style AIs (ms). */
export const searchBudget = (d: AiDifficulty) => byDifficulty(d, 40, 120, 450);

/** Chance the AI deliberately plays a sub-optimal move. */
export const blunderRate = (d: AiDifficulty) => byDifficulty(d, 0.45, 0.15, 0);
