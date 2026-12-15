import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';

export const MM_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'] as const;
export const MM_COLOR_NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'] as const;
export const MM_CODE_LENGTH = 4;
export const MM_MAX_ATTEMPTS = 10;

export interface MastermindGuess {
  code: number[];
  /** Right colour, right position. */
  exact: number;
  /** Right colour, wrong position. */
  partial: number;
}

export interface MastermindState extends BaseGameState {
  phase: 'setting' | 'guessing';
  codemaker: PlayerIndex;
  codebreaker: PlayerIndex;
  /** The secret – only ever sent to the codemaker (or to both once the match is over). */
  secret: number[] | null;
  guesses: MastermindGuess[];
  maxAttempts: number;
}

export interface MastermindView extends Omit<MastermindState, 'secret'> {
  secret: number[] | null;
  secretSet: boolean;
}

export type MastermindMove = { type: 'secret'; code: number[] } | { type: 'guess'; code: number[] };

export function scoreGuess(secret: number[], guess: number[]): { exact: number; partial: number } {
  let exact = 0;
  const secretCounts = new Array(MM_COLORS.length).fill(0);
  const guessCounts = new Array(MM_COLORS.length).fill(0);
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) exact++;
    else {
      secretCounts[secret[i]]++;
      guessCounts[guess[i]]++;
    }
  }
  const partial = secretCounts.reduce((sum, n, c) => sum + Math.min(n, guessCounts[c]), 0);
  return { exact, partial };
}

const codeSchema = z.array(z.number().int().min(0).max(MM_COLORS.length - 1)).length(MM_CODE_LENGTH);

export const mastermind: GameModule<MastermindState, MastermindView, MastermindMove> = {
  type: 'mastermind',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('secret'), code: codeSchema }).strict(),
    z.object({ type: z.literal('guess'), code: codeSchema }).strict(),
  ]),
  /** The match starter is the codemaker; roles swap every rematch. */
  create: (_o, starter) => ({
    ...baseState(starter),
    phase: 'setting',
    codemaker: starter,
    codebreaker: other(starter),
    secret: null,
    guesses: [],
    maxAttempts: MM_MAX_ATTEMPTS,
  }),
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (move.type === 'secret') {
      if (prev.phase !== 'setting' || player !== prev.codemaker) return fail('Only the codemaker sets the secret code.');
      const state = clone(prev);
      state.secret = [...move.code];
      state.phase = 'guessing';
      state.turn = state.codebreaker;
      return ok(state);
    }
    if (prev.phase !== 'guessing' || player !== prev.codebreaker) return fail('Only the codebreaker can guess.');
    const state = clone(prev);
    const result = scoreGuess(state.secret!, move.code);
    state.guesses.push({ code: [...move.code], ...result });
    state.moveCount++;
    if (result.exact === MM_CODE_LENGTH) {
      state.scores[player] = 1;
      return ok(finishWith(state, player));
    }
    if (state.guesses.length >= state.maxAttempts) {
      state.scores[state.codemaker] = 1;
      return ok(finishWith(state, state.codemaker));
    }
    return ok(state);
  },
  view(state, viewer) {
    const reveal = state.finished || viewer === state.codemaker;
    return { ...state, secret: reveal && state.secret ? [...state.secret] : null, secretSet: state.secret !== null };
  },
  summary: (s) =>
    s.winner === s.codebreaker ? `Cracked in ${s.guesses.length} guess${s.guesses.length === 1 ? '' : 'es'}` : `Code held for ${s.maxAttempts} guesses`,
};
