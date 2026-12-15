import { TIC_TAC_TOE_LINES, type TicTacToeMove, type TicTacToeState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { pickOne } from '../random';
import type { GameAI } from '../types';

const winner = (b: (PlayerIndex | null)[]) => {
  for (const [a, c, d] of TIC_TAC_TOE_LINES) if (b[a] !== null && b[a] === b[c] && b[a] === b[d]) return b[a];
  return null;
};
const empties = (b: (PlayerIndex | null)[]) => b.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);

/** Perfect play: full minimax (the board is tiny). */
function minimax(b: (PlayerIndex | null)[], toMove: PlayerIndex, me: PlayerIndex, depth: number): number {
  const w = winner(b);
  if (w !== null) return w === me ? 10 - depth : depth - 10;
  const free = empties(b);
  if (!free.length) return 0;
  const scores = free.map((i) => {
    b[i] = toMove;
    const v = minimax(b, toMove === 0 ? 1 : 0, me, depth + 1);
    b[i] = null;
    return v;
  });
  return toMove === me ? Math.max(...scores) : Math.min(...scores);
}

function winningCell(b: (PlayerIndex | null)[], p: PlayerIndex) {
  return empties(b).find((i) => {
    b[i] = p;
    const w = winner(b) === p;
    b[i] = null;
    return w;
  });
}

export const ticTacToeAI: GameAI<TicTacToeState, TicTacToeMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    const b = [...view.board];
    const free = empties(b);
    if (!free.length) return null;
    const opp: PlayerIndex = me === 0 ? 1 : 0;
    if (difficulty === 'easy') {
      // Random legal moves, but grabs an obvious win half the time.
      const win = winningCell(b, me);
      return { cell: win !== undefined && random() < 0.5 ? win : pickOne(random, free) };
    }
    if (difficulty === 'medium') {
      const win = winningCell(b, me);
      if (win !== undefined) return { cell: win };
      const block = winningCell(b, opp);
      if (block !== undefined) return { cell: block };
      if (b[4] === null) return { cell: 4 };
      const corners = [0, 2, 6, 8].filter((i) => b[i] === null);
      return { cell: corners.length && random() < 0.7 ? pickOne(random, corners) : pickOne(random, free) };
    }
    let best = -Infinity;
    let bestCells: number[] = [];
    for (const i of free) {
      b[i] = me;
      const v = minimax(b, opp, me, 1);
      b[i] = null;
      if (v > best) {
        best = v;
        bestCells = [i];
      } else if (v === best) bestCells.push(i);
    }
    return { cell: pickOne(random, bestCells) };
  },
};
