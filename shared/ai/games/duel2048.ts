import { slide2048, type Dir, type Duel2048Move, type Duel2048State } from '../../game-rules';
import { byDifficulty } from '../difficulty';
import { pickOne } from '../random';
import type { GameAI } from '../types';

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

/** Board heuristic: empty cells, monotonic rows/columns and the big tile in a corner. */
function heuristic(b: number[]): number {
  const empty = b.filter((v) => !v).length;
  const max = Math.max(...b);
  const corner = [b[0], b[3], b[12], b[15]].includes(max) ? max * 2 : 0;
  let mono = 0;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      mono -= Math.abs(Math.log2(b[i * 4 + j] || 1) - Math.log2(b[i * 4 + j + 1] || 1));
      mono -= Math.abs(Math.log2(b[j * 4 + i] || 1) - Math.log2(b[(j + 1) * 4 + i] || 1));
    }
  return empty * 40 + corner + mono * 12;
}

/** Expectimax: our move, then the average over random tile spawns (depth 2 for Hard). */
function expectimax(b: number[], depth: number): number {
  if (depth === 0) return heuristic(b);
  let best = -Infinity;
  for (const d of DIRS) {
    const r = slide2048(b, d);
    if (!r) continue;
    const empties = r.board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    let total = 0;
    const sample = empties.length > 6 ? empties.filter((_, k) => k % 2 === 0) : empties;
    for (const i of sample) {
      const nb = [...r.board];
      nb[i] = 2;
      total += expectimax(nb, depth - 1) * 0.9;
      nb[i] = 4;
      total += expectimax(nb, depth - 1) * 0.1;
    }
    best = Math.max(best, r.gained + (sample.length ? total / sample.length : heuristic(r.board)));
  }
  return best === -Infinity ? -1e6 : best;
}

export const duel2048AI: GameAI<Duel2048State, Duel2048Move> = {
  delay: ({ view, me, difficulty, random }) => (view.finished || view.stuck[me] ? null : byDifficulty(difficulty, 900, 600, 420) + random() * 200),
  choose({ view, me, difficulty, random }) {
    const b = view.boards[me];
    const legal = DIRS.filter((d) => slide2048(b, d));
    if (!legal.length) return null;
    if (difficulty === 'easy') {
      // Prefers a corner strategy but often wanders.
      const pref = (['left', 'down', 'right', 'up'] as Dir[]).find((d) => legal.includes(d))!;
      return { dir: random() < 0.6 ? pref : pickOne(random, legal) };
    }
    const depth = difficulty === 'medium' ? 1 : 2;
    let best: Dir = legal[0];
    let bestV = -Infinity;
    for (const d of legal) {
      const r = slide2048(b, d)!;
      const v = r.gained + expectimax(r.board, depth - 1) + (difficulty === 'medium' ? random() * 20 : 0);
      if (v > bestV) {
        bestV = v;
        best = d;
      }
    }
    return { dir: best };
  },
};
