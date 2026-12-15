import type { DotsAndBoxesMove, DotsAndBoxesState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

type Lines = { h: (PlayerIndex | null)[][]; v: (PlayerIndex | null)[][]; n: number };

const allMoves = (L: Lines): DotsAndBoxesMove[] => {
  const out: DotsAndBoxesMove[] = [];
  L.h.forEach((row, r) => row.forEach((x, c) => x === null && out.push({ orientation: 'h', row: r, col: c })));
  L.v.forEach((row, r) => row.forEach((x, c) => x === null && out.push({ orientation: 'v', row: r, col: c })));
  return out;
};
const sides = (L: Lines, r: number, c: number) => [L.h[r][c], L.h[r + 1][c], L.v[r][c], L.v[r][c + 1]].filter((x) => x !== null).length;
const adjBoxes = (L: Lines, m: DotsAndBoxesMove): [number, number][] =>
  (m.orientation === 'h' ? [[m.row - 1, m.col], [m.row, m.col]] : [[m.row, m.col - 1], [m.row, m.col]]).filter(([r, c]) => r >= 0 && c >= 0 && r < L.n && c < L.n) as [number, number][];
const set = (L: Lines, m: DotsAndBoxesMove, v: PlayerIndex | null) => ((m.orientation === 'h' ? L.h : L.v)[m.row][m.col] = v);

/** Boxes this line would complete right now. */
const completes = (L: Lines, m: DotsAndBoxesMove) => adjBoxes(L, m).filter(([r, c]) => sides(L, r, c) === 3).length;
/** Boxes this line would leave on 3 sides (gifts to the opponent). */
const gives = (L: Lines, m: DotsAndBoxesMove) => adjBoxes(L, m).filter(([r, c]) => sides(L, r, c) === 2).length;

/** How many boxes the opponent can grab in a row after we play `m` (greedy chain length). */
function chainAfter(L: Lines, m: DotsAndBoxesMove): number {
  const placed: DotsAndBoxesMove[] = [m];
  set(L, m, 0);
  let taken = 0;
  for (;;) {
    const grab = allMoves(L).find((x) => completes(L, x) > 0);
    if (!grab) break;
    taken += completes(L, grab);
    set(L, grab, 0);
    placed.push(grab);
  }
  placed.forEach((x) => set(L, x, null));
  return taken;
}

export const dotsAndBoxesAI: GameAI<DotsAndBoxesState, DotsAndBoxesMove> = {
  delay: myTurnDelay,
  choose({ view, difficulty, random }) {
    const L: Lines = { h: view.horizontal.map((r) => [...r]), v: view.vertical.map((r) => [...r]), n: view.size };
    const moves = allMoves(L);
    if (!moves.length) return null;
    const scoring = moves.filter((m) => completes(L, m) > 0);
    const safe = moves.filter((m) => completes(L, m) === 0 && gives(L, m) === 0);
    if (difficulty === 'easy') {
      if (scoring.length && random() < 0.6) return pickOne(random, scoring);
      return pickOne(random, safe.length && random() < 0.5 ? safe : moves);
    }
    if (scoring.length) return argmax(random, scoring, (m) => completes(L, m));
    if (safe.length) return pickOne(random, safe);
    // Every move gifts boxes: give away the smallest chain (Hard counts the chains exactly).
    if (difficulty === 'medium') return argmax(random, moves, (m) => -gives(L, m));
    return argmax(random, moves, (m) => -chainAfter(L, m));
  },
};
