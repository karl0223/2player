import { pitIndex, storeOf, type MancalaMove, type MancalaState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

const legal = (s: MancalaState) => [0, 1, 2, 3, 4, 5].filter((i) => s.pits[pitIndex(s.turn as PlayerIndex, i)] > 0).map((pit) => ({ pit }));

export function evaluateMancala(s: MancalaState, me: PlayerIndex) {
  const opp: PlayerIndex = me === 0 ? 1 : 0;
  const side = (p: PlayerIndex) => [0, 1, 2, 3, 4, 5].reduce((a, i) => a + s.pits[pitIndex(p, i)], 0);
  return (s.pits[storeOf(me)] - s.pits[storeOf(opp)]) * 4 + (side(me) - side(opp));
}

export const mancalaAI: GameAI<MancalaState, MancalaMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const moves = legal(view);
    if (!moves.length) return null;
    if (difficulty === 'easy' && random() < 0.6) return pickOne(random, moves);
    const m = alphaBeta<MancalaState, MancalaMove>(
      { gameType: 'mancala', moves: legal, evaluate: evaluateMancala },
      view,
      me,
      byDifficulty(difficulty, 1, 3, 10),
      Math.min(deadline, performance.now() + searchBudget(difficulty)),
    );
    return m ?? pickOne(random, moves);
  },
};
