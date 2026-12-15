import { MORRIS_ADJ, MORRIS_MILLS, morrisCanFly, morrisRemovable, type MorrisMove, type MorrisState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

export function morrisMoves(s: MorrisState): MorrisMove[] {
  const p = s.turn as PlayerIndex;
  const opp: PlayerIndex = p === 0 ? 1 : 0;
  if (s.removing) return morrisRemovable(s.board, opp).map((point) => ({ type: 'remove', point }));
  const empty = s.board.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0);
  if (s.toPlace[p] > 0) return empty.map((point) => ({ type: 'place', point }));
  const out: MorrisMove[] = [];
  const fly = morrisCanFly(s, p);
  s.board.forEach((x, from) => {
    if (x !== p) return;
    for (const to of fly ? empty : MORRIS_ADJ[from].filter((j) => s.board[j] === null)) out.push({ type: 'move', from, to });
  });
  return out;
}

export function evaluateMorris(s: MorrisState, me: PlayerIndex): number {
  const opp: PlayerIndex = me === 0 ? 1 : 0;
  const count = (p: PlayerIndex) => s.board.filter((x) => x === p).length + s.toPlace[p];
  let score = (count(me) - count(opp)) * 100;
  for (const mill of MORRIS_MILLS) {
    const vals = mill.map((i) => s.board[i]);
    const mine = vals.filter((v) => v === me).length;
    const theirs = vals.filter((v) => v === opp).length;
    if (mine === 2 && theirs === 0) score += 18;
    if (theirs === 2 && mine === 0) score -= 22;
    if (mine === 3) score += 8;
  }
  const mobility = (p: PlayerIndex) => s.board.reduce<number>((a, x, i) => a + (x === p ? MORRIS_ADJ[i].filter((j) => s.board[j] === null).length : 0), 0);
  score += (mobility(me) - mobility(opp)) * 3;
  if (s.removing) score += s.turn === me ? 60 : -60;
  return score;
}

export const nineMensMorrisAI: GameAI<MorrisState, MorrisMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const legal = morrisMoves(view);
    if (!legal.length) return null;
    if (difficulty === 'easy' && random() < 0.55) return pickOne(random, legal);
    const m = alphaBeta<MorrisState, MorrisMove>(
      { gameType: 'nine-mens-morris', moves: morrisMoves, evaluate: evaluateMorris },
      view,
      me,
      byDifficulty(difficulty, 1, 2, 5),
      Math.min(deadline, performance.now() + searchBudget(difficulty)),
    );
    return m ?? pickOne(random, legal);
  },
};
