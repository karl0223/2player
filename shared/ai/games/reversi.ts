import { reversiMoves, type ReversiMove, type ReversiState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

/** Classic positional weights: corners great, X/C-squares next to corners risky. */
const W = [
  [100, -20, 10, 5, 5, 10, -20, 100],
  [-20, -50, -2, -2, -2, -2, -50, -20],
  [10, -2, 1, 1, 1, 1, -2, 10],
  [5, -2, 1, 0, 0, 1, -2, 5],
  [5, -2, 1, 0, 0, 1, -2, 5],
  [10, -2, 1, 1, 1, 1, -2, 10],
  [-20, -50, -2, -2, -2, -2, -50, -20],
  [100, -20, 10, 5, 5, 10, -20, 100],
];

export function evaluateReversi(s: ReversiState, me: PlayerIndex): number {
  const opp: PlayerIndex = me === 0 ? 1 : 0;
  let pos = 0;
  let discs = 0;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      if (s.board[r][c] === me) {
        pos += W[r][c];
        discs++;
      } else if (s.board[r][c] === opp) {
        pos -= W[r][c];
        discs--;
      }
    }
  const mobility = reversiMoves(s.board, me).length - reversiMoves(s.board, opp).length;
  const empties = s.board.flat().filter((x) => x === null).length;
  // Disc count matters only near the end.
  return pos + mobility * 8 + (empties < 12 ? discs * 10 : 0);
}

export const reversiAI: GameAI<ReversiState, ReversiMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const moves = reversiMoves(view.board, me);
    if (!moves.length) return null;
    if (difficulty === 'easy') return pickOne(random, moves);
    if (difficulty === 'medium') {
      // Greedy positional choice (1-ply), with a little noise.
      const scored = moves.map((m) => ({ m, v: W[m.row][m.col] + random() * 6 }));
      scored.sort((a, b) => b.v - a.v);
      return scored[0].m;
    }
    const m = alphaBeta<ReversiState, ReversiMove>(
      {
        gameType: 'reversi',
        moves: (s) => reversiMoves(s.board, s.turn as PlayerIndex),
        evaluate: evaluateReversi,
        order: (_s, ms) => [...ms].sort((a, b) => W[b.row][b.col] - W[a.row][a.col]),
      },
      view,
      me,
      byDifficulty(difficulty, 1, 2, 6),
      Math.min(deadline, performance.now() + searchBudget(difficulty)),
    );
    return m ?? pickOne(random, moves);
  },
};
