import { MM_CODE_LENGTH, MM_COLORS, scoreGuess, type MastermindMove, type MastermindView } from '../../game-rules';
import { turnDelay } from '../difficulty';
import { pickOne } from '../random';
import type { GameAI } from '../types';

const ALL_CODES: number[][] = [];
for (let a = 0; a < MM_COLORS.length; a++)
  for (let b = 0; b < MM_COLORS.length; b++)
    for (let c = 0; c < MM_COLORS.length; c++) for (let d = 0; d < MM_COLORS.length; d++) ALL_CODES.push([a, b, c, d]);

/** Codes consistent with every feedback received so far. */
export function consistentCodes(guesses: { code: number[]; exact: number; partial: number }[]) {
  return ALL_CODES.filter((code) => guesses.every((g) => {
    const r = scoreGuess(code, g.code);
    return r.exact === g.exact && r.partial === g.partial;
  }));
}

export const mastermindAI: GameAI<MastermindView, MastermindMove> = {
  delay(ctx) {
    const { view, me } = ctx;
    if (view.finished || view.turn !== me) return null;
    return turnDelay(ctx.difficulty, ctx.random) + (view.phase === 'guessing' ? 300 : 0);
  },
  choose({ view, me, difficulty, random }) {
    if (view.phase === 'setting') {
      // Codemaker: a random secret (kept server-side; never shown to the codebreaker).
      return view.codemaker === me ? { type: 'secret', code: Array.from({ length: MM_CODE_LENGTH }, () => Math.floor(random() * MM_COLORS.length)) } : null;
    }
    if (view.codebreaker !== me) return null;
    // Codebreaker: only uses its own guesses and their public feedback.
    const recent = difficulty === 'medium' ? view.guesses.slice(-3) : view.guesses;
    const pool = consistentCodes(recent).filter((c) => !view.guesses.some((g) => g.code.join() === c.join()));
    if (difficulty === 'easy' && random() < 0.55) return { type: 'guess', code: pickOne(random, ALL_CODES) };
    if (!view.guesses.length && difficulty === 'hard') return { type: 'guess', code: [0, 0, 1, 1] }; // Knuth's opener
    return { type: 'guess', code: pool.length ? pickOne(random, pool) : pickOne(random, ALL_CODES) };
  },
};
