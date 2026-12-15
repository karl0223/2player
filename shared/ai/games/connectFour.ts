import { C4_COLS, C4_ROWS, type ConnectFourMove, type ConnectFourState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { byDifficulty, searchBudget } from '../difficulty';
import { pickOne } from '../random';
import { alphaBeta } from '../search';
import type { GameAI } from '../types';

type Board = (PlayerIndex | null)[][];
const legalCols = (b: Board) => Array.from({ length: C4_COLS }, (_, c) => c).filter((c) => b[0][c] === null);
const dropRow = (b: Board, c: number) => {
  for (let r = C4_ROWS - 1; r >= 0; r--) if (b[r][c] === null) return r;
  return -1;
};
function wins(b: Board, c: number, p: PlayerIndex) {
  const r = dropRow(b, c);
  if (r < 0) return false;
  b[r][c] = p;
  let found = false;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    let n = 1;
    for (const s of [1, -1]) {
      let rr = r + dr * s;
      let cc = c + dc * s;
      while (rr >= 0 && rr < C4_ROWS && cc >= 0 && cc < C4_COLS && b[rr][cc] === p) {
        n++;
        rr += dr * s;
        cc += dc * s;
      }
    }
    if (n >= 4) found = true;
  }
  b[r][c] = null;
  return found;
}

/** Window-based heuristic: centre control + open 2s/3s, opponent's threats weighted higher. */
export function evaluateC4(s: ConnectFourState, me: PlayerIndex): number {
  const b = s.board;
  const opp: PlayerIndex = me === 0 ? 1 : 0;
  let score = 0;
  for (let r = 0; r < C4_ROWS; r++) if (b[r][3] === me) score += 3;
  else if (b[r][3] === opp) score -= 3;
  const windowScore = (cells: (PlayerIndex | null)[]) => {
    const mine = cells.filter((x) => x === me).length;
    const theirs = cells.filter((x) => x === opp).length;
    if (mine && theirs) return 0;
    if (mine === 3) return 5;
    if (mine === 2) return 2;
    if (theirs === 3) return -6;
    if (theirs === 2) return -2;
    return 0;
  };
  for (let r = 0; r < C4_ROWS; r++)
    for (let c = 0; c < C4_COLS; c++)
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const cells: (PlayerIndex | null)[] = [];
        for (let k = 0; k < 4; k++) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (rr < 0 || rr >= C4_ROWS || cc < 0 || cc >= C4_COLS) break;
          cells.push(b[rr][cc]);
        }
        if (cells.length === 4) score += windowScore(cells);
      }
  return score;
}

const centreFirst = (_s: ConnectFourState, moves: ConnectFourMove[]) => [...moves].sort((a, b) => Math.abs(a.column - 3) - Math.abs(b.column - 3));

export const connectFourAI: GameAI<ConnectFourState, ConnectFourMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random, deadline }) {
    const b = view.board.map((r) => [...r]);
    const cols = legalCols(b);
    if (!cols.length) return null;
    const opp: PlayerIndex = me === 0 ? 1 : 0;
    const win = cols.find((c) => wins(b, c, me));
    const block = cols.find((c) => wins(b, c, opp));
    if (difficulty === 'easy') {
      if (win !== undefined && random() < 0.6) return { column: win };
      if (block !== undefined && random() < 0.35) return { column: block };
      return { column: pickOne(random, cols) };
    }
    if (win !== undefined) return { column: win };
    if (block !== undefined) return { column: block };
    const depth = byDifficulty(difficulty, 1, 3, 9);
    const end = Math.min(deadline, performance.now() + searchBudget(difficulty));
    const m = alphaBeta<ConnectFourState, ConnectFourMove>(
      { gameType: 'connect-four', moves: (s) => legalCols(s.board).map((column) => ({ column })), evaluate: evaluateC4, order: centreFirst },
      view,
      me,
      depth,
      end,
    );
    return m ?? { column: pickOne(random, cols) };
  },
};
