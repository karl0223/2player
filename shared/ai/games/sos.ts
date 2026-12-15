import { findSosThrough, type SosLetter, type SosMove, type SosState } from '../../game-rules';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

function scoreOf(board: (SosLetter | null)[][], m: SosMove) {
  board[m.row][m.col] = m.letter;
  const n = findSosThrough(board, m.row, m.col).length;
  board[m.row][m.col] = null;
  return n;
}

/** Best number of SOS the opponent could make immediately after `m`. */
function bestReply(board: (SosLetter | null)[][], m: SosMove, all: SosMove[]) {
  board[m.row][m.col] = m.letter;
  let best = 0;
  for (const o of all) {
    if (board[o.row][o.col] !== null) continue;
    best = Math.max(best, scoreOf(board, o));
    if (best >= 2) break;
  }
  board[m.row][m.col] = null;
  return best;
}

export const sosAI: GameAI<SosState, SosMove> = {
  delay: myTurnDelay,
  choose({ view, difficulty, random }) {
    const board = view.board.map((r) => [...r]);
    const moves: SosMove[] = [];
    board.forEach((row, r) => row.forEach((x, c) => x === null && (['S', 'O'] as SosLetter[]).forEach((letter) => moves.push({ row: r, col: c, letter }))));
    if (!moves.length) return null;
    const scoring = moves.filter((m) => scoreOf(board, m) > 0);
    if (difficulty === 'easy') return scoring.length && random() < 0.55 ? pickOne(random, scoring) : pickOne(random, moves);
    if (scoring.length) return argmax(random, scoring, (m) => scoreOf(board, m));
    // No score available: avoid setting one up for the opponent.
    if (difficulty === 'medium') {
      const sample = moves.length > 60 ? moves.filter(() => random() < 0.5) : moves;
      return argmax(random, sample.length ? sample : moves, (m) => -bestReply(board, m, moves) * 10 + random());
    }
    return argmax(random, moves, (m) => -bestReply(board, m, moves) * 10 + (m.letter === 'S' ? 0.3 : 0) + random() * 0.2);
  },
};
