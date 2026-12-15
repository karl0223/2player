import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';

/**
 * Two-player Chinese Checkers on the 121-hole star.
 * Cube coordinates (x, y, z) with x + y + z = 0; a hole is "x,y".
 * The star is the union of two big triangles: {all coords ≥ -4} ∪ {all coords ≤ 4}.
 * Player 1 starts in the bottom triangle (z ≥ 5) and must reach the top one (z ≤ -5).
 */
export interface Hole {
  x: number;
  y: number;
  z: number;
  key: string;
}

export const CC_HOLES: Hole[] = [];
for (let x = -8; x <= 8; x++)
  for (let y = -8; y <= 8; y++) {
    const z = -x - y;
    const t1 = x >= -4 && y >= -4 && z >= -4;
    const t2 = x <= 4 && y <= 4 && z <= 4;
    if (t1 || t2) CC_HOLES.push({ x, y, z, key: `${x},${y}` });
  }
export const CC_HOLE_SET = new Set(CC_HOLES.map((h) => h.key));
const HOLE_BY_KEY = new Map(CC_HOLES.map((h) => [h.key, h]));
export const CC_DIRS: [number, number][] = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];

/** Home triangles: Player 1 bottom (z ≥ 5), Player 2 top (z ≤ -5). */
export const ccHome = (p: PlayerIndex) => CC_HOLES.filter((h) => (p === 0 ? h.z >= 5 : h.z <= -5)).map((h) => h.key);
export const ccTarget = (p: PlayerIndex) => ccHome(other(p));
const MAX_PLIES = 400;

export interface ChineseCheckersState extends BaseGameState {
  /** hole key → owner */
  pegs: Record<string, PlayerIndex>;
  lastMove: { from: string; to: string; path: string[] } | null;
}

export type ChineseCheckersMove = { from: string; to: string };

const add = (key: string, dx: number, dy: number, k = 1) => {
  const h = HOLE_BY_KEY.get(key)!;
  return `${h.x + dx * k},${h.y + dy * k}`;
};

/** Destinations reachable from `from`, with the hop path to each. */
export function ccDestinations(pegs: Record<string, PlayerIndex>, from: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const [dx, dy] of CC_DIRS) {
    const n = add(from, dx, dy);
    if (CC_HOLE_SET.has(n) && pegs[n] === undefined) result.set(n, [from, n]);
  }
  // Chains of hops over a single adjacent peg.
  const queue: string[][] = [[from]];
  const seen = new Set([from]);
  while (queue.length) {
    const path = queue.shift()!;
    const cur = path[path.length - 1];
    for (const [dx, dy] of CC_DIRS) {
      const over = add(cur, dx, dy);
      const land = add(cur, dx, dy, 2);
      if (!CC_HOLE_SET.has(land) || pegs[over] === undefined || pegs[land] !== undefined || land === from || seen.has(land)) continue;
      seen.add(land);
      const next = [...path, land];
      if (!result.has(land)) result.set(land, next);
      queue.push(next);
    }
  }
  return result;
}

/** A player wins when their target triangle is completely filled and contains at least one of their pegs. */
export function ccHasWon(pegs: Record<string, PlayerIndex>, p: PlayerIndex) {
  const target = ccTarget(p);
  return target.every((k) => pegs[k] !== undefined) && target.some((k) => pegs[k] === p);
}

const inTarget = (pegs: Record<string, PlayerIndex>, p: PlayerIndex) => ccTarget(p).filter((k) => pegs[k] === p).length;
const keySchema = z.string().regex(/^-?\d,-?\d$/);

export const chineseCheckers: GameModule<ChineseCheckersState, ChineseCheckersState, ChineseCheckersMove> = {
  type: 'chinese-checkers',
  moveSchema: z.object({ from: keySchema, to: keySchema }).strict(),
  create(_o, starter) {
    const pegs: Record<string, PlayerIndex> = {};
    for (const k of ccHome(0)) pegs[k] = 0;
    for (const k of ccHome(1)) pegs[k] = 1;
    return { ...baseState(starter), pegs, lastMove: null };
  },
  applyMove(prev, player, { from, to }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (prev.pegs[from] !== player) return fail('Move one of your own marbles.');
    const dest = ccDestinations(prev.pegs, from);
    const path = dest.get(to);
    if (!path) return fail('That marble can’t reach that hole.');
    const s = clone(prev);
    delete s.pegs[from];
    s.pegs[to] = player;
    s.lastMove = { from, to, path };
    s.moveCount++;
    s.scores = [inTarget(s.pegs, 0), inTarget(s.pegs, 1)];
    if (ccHasWon(s.pegs, player)) return ok(finishWith(s, player));
    if (s.moveCount >= MAX_PLIES) return ok(finishWith(s, s.scores[0] === s.scores[1] ? null : s.scores[0] > s.scores[1] ? 0 : 1));
    s.turn = other(player);
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} marbles home`,
};
