import { GOMOKU_SIZE, type GomokuMove, type GomokuState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

const N = GOMOKU_SIZE;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

/** Pattern value of placing `p` at (r,c): longest runs with open ends in each direction. */
function patternScore(b: (PlayerIndex | null)[][], r: number, c: number, p: PlayerIndex): number {
  let total = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let open = 0;
    for (const s of [1, -1]) {
      let rr = r + dr * s;
      let cc = c + dc * s;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr][cc] === p) {
        count++;
        rr += dr * s;
        cc += dc * s;
      }
      if (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr][cc] === null) open++;
    }
    if (count >= 5) total += 1_000_000;
    else if (count === 4) total += open === 2 ? 100_000 : open === 1 ? 12_000 : 0;
    else if (count === 3) total += open === 2 ? 8_000 : open === 1 ? 600 : 0;
    else if (count === 2) total += open === 2 ? 300 : open === 1 ? 40 : 0;
    else total += open * 4;
  }
  return total;
}

/** Empty points near existing stones (the only sensible candidates). */
function candidates(b: (PlayerIndex | null)[][]): GomokuMove[] {
  const out: GomokuMove[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      if (b[r][c] !== null) continue;
      let near = false;
      for (let dr = -2; dr <= 2 && !near; dr++)
        for (let dc = -2; dc <= 2 && !near; dc++) if (b[r + dr]?.[c + dc] !== undefined && b[r + dr][c + dc] !== null) near = true;
      if (near) out.push({ row: r, col: c });
    }
  return out.length ? out : [{ row: 7, col: 7 }];
}

export const gomokuAI: GameAI<GomokuState, GomokuMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    const b = view.board;
    const opp: PlayerIndex = me === 0 ? 1 : 0;
    const cands = candidates(b);
    // Attack value vs. defence value; harder levels weight defence properly and look one reply ahead.
    const defenceWeight = difficulty === 'easy' ? 0.35 : difficulty === 'medium' ? 0.85 : 1.05;
    const score = (m: GomokuMove) => patternScore(b, m.row, m.col, me) + patternScore(b, m.row, m.col, opp) * defenceWeight;
    if (difficulty === 'easy') {
      const ranked = [...cands].sort((x, y) => score(y) - score(x));
      return random() < 0.55 ? ranked[0] : pickOne(random, ranked.slice(0, Math.min(8, ranked.length)));
    }
    if (difficulty === 'medium') return argmax(random, cands, (m) => score(m) + random() * 20);
    // Hard: shortlist by heuristic, then subtract the opponent's best reply.
    const shortlist = [...cands].sort((x, y) => score(y) - score(x)).slice(0, 10);
    return argmax(random, shortlist, (m) => {
      const own = patternScore(b, m.row, m.col, me);
      if (own >= 1_000_000) return Infinity;
      b[m.row][m.col] = me;
      let reply = 0;
      for (const o of candidates(b)) reply = Math.max(reply, patternScore(b, o.row, o.col, opp));
      b[m.row][m.col] = null;
      return own + patternScore(b, m.row, m.col, opp) - reply * 0.9;
    });
  },
};
