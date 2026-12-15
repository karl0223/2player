import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishByScore, ok, other, turnGuard, type GameModule } from './common';

/**
 * Kalah (6 pits, 4 seeds). pits[0..5] = Player 1's pits, pits[6] = Player 1's store,
 * pits[7..12] = Player 2's pits, pits[13] = Player 2's store. Sowing is counter-clockwise.
 */
export const MANCALA_SEEDS = 4;
export const storeOf = (p: PlayerIndex) => (p === 0 ? 6 : 13);
export const pitIndex = (p: PlayerIndex, pit: number) => (p === 0 ? pit : 7 + pit);

export interface MancalaState extends BaseGameState {
  pits: number[];
  lastMove: { player: PlayerIndex; pit: number; extraTurn: boolean; captured: number } | null;
}

export type MancalaMove = { pit: number };

const sideEmpty = (pits: number[], p: PlayerIndex) => [0, 1, 2, 3, 4, 5].every((i) => pits[pitIndex(p, i)] === 0);

export const mancala: GameModule<MancalaState, MancalaState, MancalaMove> = {
  type: 'mancala',
  moveSchema: z.object({ pit: z.number().int().min(0).max(5) }).strict(),
  create: (_o, starter) => ({
    ...baseState(starter),
    pits: Array.from({ length: 14 }, (_, i) => (i === 6 || i === 13 ? 0 : MANCALA_SEEDS)),
    lastMove: null,
  }),
  applyMove(prev, player, { pit }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const start = pitIndex(player, pit);
    if (prev.pits[start] === 0) return fail('That pit is empty.');
    const s = clone(prev);
    let seeds = s.pits[start];
    s.pits[start] = 0;
    let i = start;
    const skip = storeOf(other(player));
    while (seeds > 0) {
      i = (i + 1) % 14;
      if (i === skip) continue;
      s.pits[i]++;
      seeds--;
    }
    let captured = 0;
    const ownSide = player === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12;
    const opposite = 12 - i;
    if (ownSide && s.pits[i] === 1 && s.pits[opposite] > 0) {
      captured = s.pits[opposite] + 1;
      s.pits[storeOf(player)] += captured;
      s.pits[i] = 0;
      s.pits[opposite] = 0;
    }
    const extraTurn = i === storeOf(player);
    s.moveCount++;
    s.lastMove = { player, pit, extraTurn, captured };
    if (sideEmpty(s.pits, 0) || sideEmpty(s.pits, 1)) {
      for (const p of [0, 1] as PlayerIndex[]) for (let k = 0; k < 6; k++) {
        s.pits[storeOf(p)] += s.pits[pitIndex(p, k)];
        s.pits[pitIndex(p, k)] = 0;
      }
      s.scores = [s.pits[6], s.pits[13]];
      return ok(finishByScore(s));
    }
    s.scores = [s.pits[6], s.pits[13]];
    s.turn = extraTurn ? player : other(player);
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} seeds`,
};
