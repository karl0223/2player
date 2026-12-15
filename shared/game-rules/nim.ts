import { z } from 'zod';
import type { BaseGameState } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';

export const NIM_PILES = [3, 5, 7];

export interface NimState extends BaseGameState {
  piles: number[];
  initialPiles: number[];
  lastMove: { player: 0 | 1; pile: number; count: number } | null;
}

export type NimMove = { pile: number; count: number };

/** Normal play: the player who removes the final object wins. */
export const nim: GameModule<NimState, NimState, NimMove> = {
  type: 'nim',
  moveSchema: z.object({ pile: z.number().int().min(0).max(2), count: z.number().int().min(1).max(99) }).strict(),
  create: (_o, starter) => ({ ...baseState(starter), piles: [...NIM_PILES], initialPiles: [...NIM_PILES], lastMove: null }),
  applyMove(prev, player, { pile, count }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (prev.piles[pile] === 0) return fail('That pile is empty.');
    if (count > prev.piles[pile]) return fail(`You can take at most ${prev.piles[pile]} from that pile.`);
    const state = clone(prev);
    state.piles[pile] -= count;
    state.moveCount++;
    state.lastMove = { player, pile, count };
    if (state.piles.every((p) => p === 0)) {
      state.scores[player] = 1;
      return ok(finishWith(state, player));
    }
    state.turn = other(player);
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => `Took the last object on move ${s.moveCount}`,
};
