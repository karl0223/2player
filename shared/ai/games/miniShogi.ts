import { HAND_TYPES, shogiActions, shogiInCheck, type MiniShogiMove, type MiniShogiState, type ShogiAction } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

const VALUE: Record<string, number> = { P: 100, S: 450, G: 500, B: 650, R: 800, K: 0 };
const PROMOTED: Record<string, number> = { P: 520, S: 500, B: 900, R: 1050 };

const toMove = (a: ShogiAction, promote: boolean): MiniShogiMove =>
  a.type === 'drop' ? { type: 'drop', piece: a.piece!, to: a.to } : { type: 'move', from: a.from!, to: a.to, promote };

function actionsAsMoves(s: MiniShogiState): MiniShogiMove[] {
  const out: MiniShogiMove[] = [];
  for (const a of shogiActions(s, s.turn as PlayerIndex)) {
    if (a.canPromote && !a.mustPromote) out.push(toMove(a, true), toMove(a, false));
    else out.push(toMove(a, a.mustPromote));
  }
  return out;
}

export function evaluateShogi(s: MiniShogiState, me: PlayerIndex): number {
  let score = 0;
  for (const row of s.board)
    for (const p of row) {
      if (!p) continue;
      const v = p.promoted ? PROMOTED[p.t] : VALUE[p.t];
      score += p.p === me ? v : -v;
    }
  for (const t of HAND_TYPES) score += (s.hands[me][t] - s.hands[me === 0 ? 1 : 0][t]) * VALUE[t] * 1.1;
  if (shogiInCheck(s.board, me === 0 ? 1 : 0)) score += 40;
  if (shogiInCheck(s.board, me)) score -= 40;
  return score;
}

const order = (s: MiniShogiState, moves: MiniShogiMove[]) =>
  [...moves].sort((a, b) => {
    const v = (m: MiniShogiMove) => (m.type === 'move' ? (s.board[m.to.row][m.to.col] ? VALUE[s.board[m.to.row][m.to.col]!.t] + 10 : 0) + (m.promote ? 50 : 0) : -1);
    return v(b) - v(a);
  });

export const miniShogiAI: GameAI<MiniShogiState, MiniShogiMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const legal = actionsAsMoves(view);
    if (!legal.length) return null;
    if (difficulty === 'easy' && random() < 0.5) return pickOne(random, legal);
    const m = alphaBeta<MiniShogiState, MiniShogiMove>(
      { gameType: 'mini-shogi', moves: actionsAsMoves, evaluate: evaluateShogi, order },
      view,
      me,
      byDifficulty(difficulty, 1, 2, 4),
      Math.min(deadline, performance.now() + searchBudget(difficulty) * 1.5),
    );
    return m ?? pickOne(random, legal);
  },
};
