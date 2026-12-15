import { checkersLegal, type CheckersMove, type CheckersState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

const moves = (s: CheckersState): CheckersMove[] => checkersLegal(s, s.turn as PlayerIndex).map((m) => ({ from: m.from, to: m.to }));

export function evaluateCheckers(s: CheckersState, me: PlayerIndex): number {
  let score = 0;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p) continue;
      const advance = p.p === 0 ? 7 - r : r;
      let v = p.king ? 160 : 100 + advance * 4;
      if (c === 0 || c === 7) v += 4;
      if (!p.king && ((p.p === 0 && r === 7) || (p.p === 1 && r === 0))) v += 8;
      score += p.p === me ? v : -v;
    }
  return score;
}

export const checkersAI: GameAI<CheckersState, CheckersMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const legal = checkersLegal(view, me);
    if (!legal.length) return null;
    if (difficulty === 'easy' && random() < 0.6) {
      const m = pickOne(random, legal);
      return { from: m.from, to: m.to };
    }
    const m = alphaBeta<CheckersState, CheckersMove>(
      { gameType: 'checkers', moves, evaluate: evaluateCheckers },
      view,
      me,
      byDifficulty(difficulty, 1, 3, 8),
      Math.min(deadline, performance.now() + searchBudget(difficulty)),
    );
    return m ?? { from: legal[0].from, to: legal[0].to };
  },
};
