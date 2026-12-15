import { isBorderPoint, legalMoves, pointKey, PS_GOAL_LEFT, PS_GOAL_RIGHT, PS_HEIGHT, type PaperSoccerMove, type PaperSoccerState, type Point } from '../../game-rules';
import { getGameModule } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty } from '../difficulty';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

/** Player 1 attacks the top goal (y = -1), Player 2 the bottom (y = H + 1). */
const goalY = (p: PlayerIndex) => (p === 0 ? -1 : PS_HEIGHT + 1);
const goalDist = (pt: Point, p: PlayerIndex) => Math.abs(pt.y - goalY(p)) + Math.max(0, PS_GOAL_LEFT - pt.x, pt.x - PS_GOAL_RIGHT) * 0.8;

const mod = getGameModule('paper-soccer');

/** Explore our own bounce chain (we keep moving while bouncing) and score where the ball ends. */
function plan(s: PaperSoccerState, me: PlayerIndex, budget: { nodes: number }, depthLeft: number): { value: number; first: Point | null } {
  let best = { value: -Infinity, first: null as Point | null };
  for (const to of legalMoves(s)) {
    if (--budget.nodes < 0) break;
    const r = mod.applyMove(s, me, to);
    if (!r.ok) continue;
    const n = r.state as PaperSoccerState;
    let value: number;
    if (n.finished) value = n.winner === me ? 10_000 : -10_000;
    else if (n.turn === me && depthLeft > 0) value = plan(n, me, budget, depthLeft - 1).value;
    else {
      // Ball handed to the opponent: closer to their goal is good for us; easy rebounds for them are bad.
      const opp: PlayerIndex = me === 0 ? 1 : 0;
      value = -goalDist(n.ball, me) * 10 + goalDist(n.ball, opp) * 4;
      const oppBounces = legalMoves(n).filter((q) => isBorderPoint(q) || n.visited.includes(pointKey(q))).length;
      value -= oppBounces * 3;
    }
    if (value > best.value) best = { value, first: to };
  }
  return best;
}

export const paperSoccerAI: GameAI<PaperSoccerState, PaperSoccerMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    const moves = legalMoves(view);
    if (!moves.length) return null;
    if (difficulty === 'easy') {
      return random() < 0.5 ? pickOne(random, moves) : argmax(random, moves, (m) => -goalDist(m, me) + random() * 2);
    }
    const result = plan(view, me, { nodes: byDifficulty(difficulty, 0, 300, 4000) }, byDifficulty(difficulty, 0, 3, 8));
    return result.first ?? argmax(random, moves, (m) => -goalDist(m, me));
  },
};
