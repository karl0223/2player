import { z } from 'zod';
import type { BaseGameState } from '../types';
import { baseState, clone, fail, finishByScore, finishWith, ok, rand, randInt, type GameModule } from './common';

export const D2048_SIZE = 4;
export const D2048_DURATION_MS = 180_000;
export const D2048_GOAL = 2048;
export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Duel2048State extends BaseGameState {
  boards: [number[], number[]];
  stuck: [boolean, boolean];
  remainingMs: number;
  lastSpawn: [number | null, number | null];
}

export type Duel2048Move = { dir: Dir };

function spawn(s: Duel2048State, board: number[]): number | null {
  const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!empty.length) return null;
  const i = empty[randInt(s, empty.length)];
  board[i] = rand(s) < 0.9 ? 2 : 4;
  return i;
}

/** Slide a board; returns the new board and points gained, or null if nothing moved. */
export function slide2048(board: number[], dir: Dir): { board: number[]; gained: number } | null {
  const N = D2048_SIZE;
  const out = Array(N * N).fill(0);
  let gained = 0;
  for (let line = 0; line < N; line++) {
    const idx = Array.from({ length: N }, (_, k) => {
      switch (dir) {
        case 'left': return line * N + k;
        case 'right': return line * N + (N - 1 - k);
        case 'up': return k * N + line;
        default: return (N - 1 - k) * N + line;
      }
    });
    const vals = idx.map((i) => board[i]).filter(Boolean);
    const merged: number[] = [];
    for (let k = 0; k < vals.length; k++) {
      if (k + 1 < vals.length && vals[k] === vals[k + 1]) {
        merged.push(vals[k] * 2);
        gained += vals[k] * 2;
        k++;
      } else merged.push(vals[k]);
    }
    merged.forEach((v, k) => (out[idx[k]] = v));
  }
  return out.some((v, i) => v !== board[i]) ? { board: out, gained } : null;
}

const canMove = (b: number[]) => (['up', 'down', 'left', 'right'] as Dir[]).some((d) => slide2048(b, d));

export const duel2048: GameModule<Duel2048State, Duel2048State, Duel2048Move> = {
  type: 'duel-2048',
  moveSchema: z.object({ dir: z.enum(['up', 'down', 'left', 'right']) }).strict(),
  create(_o, starter, seed) {
    const s: Duel2048State = { ...baseState(starter, null), rng: seed ?? 1, boards: [Array(16).fill(0), Array(16).fill(0)], stuck: [false, false], remainingMs: D2048_DURATION_MS, lastSpawn: [null, null] };
    // Both players start from the same position.
    spawn(s, s.boards[0]);
    spawn(s, s.boards[0]);
    s.boards[1] = [...s.boards[0]];
    return s;
  },
  applyMove(prev, player, { dir }) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.stuck[player]) return fail('Your board is full – wait for the timer.');
    const res = slide2048(prev.boards[player], dir);
    if (!res) return fail('Nothing moves that way.');
    const s = clone(prev);
    s.boards[player] = res.board;
    s.scores[player] += res.gained;
    s.moveCount++;
    s.lastSpawn[player] = spawn(s, s.boards[player]);
    if (res.board.some((v) => v >= D2048_GOAL)) return ok(finishWith(s, player));
    if (!canMove(s.boards[player])) s.stuck[player] = true;
    if (s.stuck[0] && s.stuck[1]) return ok(finishByScore(s));
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => (s.boards.some((b) => b.some((v) => v >= D2048_GOAL)) ? 'Reached 2048!' : `${s.scores[0]} – ${s.scores[1]} points`),
  realtime: {
    inputSchema: z.never(),
    applyInput() {},
    tick(s, dt) {
      if (s.finished) return false;
      const before = Math.ceil(s.remainingMs / 1000);
      s.remainingMs = Math.max(0, s.remainingMs - dt);
      if (s.remainingMs === 0) {
        finishByScore(s);
        return true;
      }
      return Math.ceil(s.remainingMs / 1000) !== before;
    },
  },
};

