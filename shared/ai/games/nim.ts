import type { NimMove, NimState } from '../../game-rules';
import { myTurnDelay } from '../common';
import { byDifficulty } from '../difficulty';
import { pickOne } from '../random';
import type { GameAI } from '../types';

/** Optimal normal-play Nim: move to a position with nim-sum 0. */
export function optimalNim(piles: number[]): NimMove | null {
  const x = piles.reduce((a, b) => a ^ b, 0);
  if (x === 0) return null;
  for (let i = 0; i < piles.length; i++) {
    const target = piles[i] ^ x;
    if (target < piles[i]) return { pile: i, count: piles[i] - target };
  }
  return null;
}

export const nimAI: GameAI<NimState, NimMove> = {
  delay: myTurnDelay,
  choose({ view, difficulty, random }) {
    const nonEmpty = view.piles.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
    if (!nonEmpty.length) return null;
    const randomMove = (): NimMove => {
      const pile = pickOne(random, nonEmpty);
      return { pile, count: 1 + Math.floor(random() * view.piles[pile]) };
    };
    // Always take the last pile when it wins immediately (even Easy sees that).
    if (nonEmpty.length === 1 && difficulty !== 'easy') return { pile: nonEmpty[0], count: view.piles[nonEmpty[0]] };
    const useOptimal = random() < byDifficulty(difficulty, 0.25, 0.65, 1);
    const best = optimalNim(view.piles);
    if (useOptimal && best) return best;
    // Losing position (or deliberately sloppy): take a small bite to prolong the game.
    if (difficulty === 'hard') {
      const pile = nonEmpty.reduce((a, b) => (view.piles[a] >= view.piles[b] ? a : b));
      return { pile, count: 1 };
    }
    return randomMove();
  },
};
