import { TIC_TAC_TOE_LINES, type UltimateMove, type UltimateState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

export function utttMoves(s: UltimateState): UltimateMove[] {
  const out: UltimateMove[] = [];
  for (let b = 0; b < 9; b++) {
    if (s.small[b] !== null || (s.active !== null && s.active !== b)) continue;
    for (let c = 0; c < 9; c++) if (s.boards[b][c] === null) out.push({ board: b, cell: c });
  }
  return out;
}

const lineScore = (cells: (PlayerIndex | 'draw' | null)[], me: PlayerIndex) => {
  let score = 0;
  for (const l of TIC_TAC_TOE_LINES) {
    const vals = l.map((i) => cells[i]);
    if (vals.includes('draw')) continue;
    const mine = vals.filter((v) => v === me).length;
    const theirs = vals.filter((v) => v !== null && v !== me).length;
    if (mine && !theirs) score += mine === 2 ? 4 : 1;
    if (theirs && !mine) score -= theirs === 2 ? 5 : 1;
  }
  return score;
};

export function evaluateUTTT(s: UltimateState, me: PlayerIndex) {
  let score = lineScore(s.small, me) * 25;
  s.small.forEach((o, b) => {
    if (o === me) score += b === 4 ? 30 : 20;
    else if (o !== null && o !== 'draw') score -= b === 4 ? 30 : 20;
    else if (o === null) score += lineScore(s.boards[b], me) * (b === 4 ? 1.5 : 1);
  });
  // Sending the opponent to a free choice is costly.
  if (s.active === null && s.turn !== me) score -= 8;
  return score;
}

export const ultimateTicTacToeAI: GameAI<UltimateState, UltimateMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const moves = utttMoves(view);
    if (!moves.length) return null;
    if (difficulty === 'easy' && random() < 0.65) return pickOne(random, moves);
    const m = alphaBeta<UltimateState, UltimateMove>(
      { gameType: 'ultimate-tic-tac-toe', moves: utttMoves, evaluate: evaluateUTTT },
      view,
      me,
      byDifficulty(difficulty, 1, 2, 6),
      Math.min(deadline, performance.now() + searchBudget(difficulty)),
    );
    return m ?? pickOne(random, moves);
  },
};
