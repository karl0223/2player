import type { z } from 'zod';
import type { BaseGameState, GameOptions, GameType, MoveResult, PlayerIndex } from '../types';

/**
 * Every game is a pure, deterministic module. The server is the only place where
 * `applyMove` runs authoritatively; the client may import helpers for rendering hints.
 */
export interface GameModule<S extends BaseGameState = BaseGameState, V = unknown, M = unknown> {
  type: GameType;
  /** Zod schema for a move payload. Unknown/extra fields are rejected. */
  moveSchema: z.ZodType<M>;
  /** `seed` initialises the PRNG for games with chance (dice, cards, generated boards). */
  create(options: GameOptions, starter: PlayerIndex, seed?: number): S;
  /** Pure: never mutates `state`. */
  applyMove(state: S, player: PlayerIndex, move: M): MoveResult<S>;
  /** Per-player projection that strips secret information. `null` viewer = public/spectator. */
  view(state: S, viewer: PlayerIndex | null): V;
  /** Short human-readable result text for match history, e.g. "5 – 3". */
  summary(state: S): string;

  /* ---- Optional real-time support (arcade games and timers) ---- */
  /** Present for games the server simulates continuously. */
  realtime?: {
    /** Continuous controls (joystick, paddle target…). */
    inputSchema: z.ZodType<unknown>;
    /** Store the latest controls for `player`. Mutates `state`. */
    applyInput(state: S, player: PlayerIndex, input: unknown): void;
    /** Advance the simulation by `dtMs`. Mutates `state`; returns true if clients should be sent a new frame. */
    tick(state: S, dtMs: number): boolean;
  };
}

/* ------------------------------ Seeded randomness ------------------------------ */

/** mulberry32 step: advances `holder.rng` and returns a float in [0, 1). Deterministic and persistable. */
export function rand(holder: { rng?: number }): number {
  holder.rng = ((holder.rng ?? 1) + 0x6d2b79f5) | 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randInt = (holder: { rng?: number }, n: number) => Math.floor(rand(holder) * n);

/** Fisher–Yates shuffle (in place) using the seeded PRNG. */
export function shuffle<T>(holder: { rng?: number }, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(holder, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const defaultSeed = () => Math.floor(Math.random() * 2 ** 31);

/** Pick a random element. */
export const pick = <T>(holder: { rng?: number }, arr: readonly T[]): T => arr[randInt(holder, arr.length)];

export const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);

export const clone = <T>(v: T): T => structuredClone(v);

export function baseState(starter: PlayerIndex, turn: PlayerIndex | null = starter): BaseGameState {
  return { turn, finished: false, winner: null, draw: false, scores: [0, 0], moveCount: 0, starter };
}

export function finishWith<S extends BaseGameState>(state: S, winner: PlayerIndex | null): S {
  state.finished = true;
  state.turn = null;
  state.winner = winner;
  state.draw = winner === null;
  return state;
}

/** Winner by score, or draw when equal. */
export function finishByScore<S extends BaseGameState>(state: S): S {
  const [a, b] = state.scores;
  return finishWith(state, a === b ? null : a > b ? 0 : 1);
}

export const fail = (error: string) => ({ ok: false as const, error });
export const ok = <S>(state: S) => ({ ok: true as const, state });

/** Guard shared by every turn-based game. Returns an error string or null. */
export function turnGuard(state: BaseGameState, player: PlayerIndex): string | null {
  if (state.finished) return 'The match is already over.';
  if (state.turn !== null && state.turn !== player) return 'It is not your turn.';
  return null;
}

export type Cell = { row: number; col: number };

export const DIRECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/**
 * Find a run of at least `length` identical non-null values through (row, col).
 * Returns the winning cells or null.
 */
export function findLineThrough<T>(
  grid: (T | null)[][],
  row: number,
  col: number,
  length: number,
): Cell[] | null {
  const value = grid[row]?.[col];
  if (value === null || value === undefined) return null;
  const rows = grid.length;
  const cols = grid[0].length;
  for (const [dr, dc] of DIRECTIONS) {
    const cells: Cell[] = [{ row, col }];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === value) {
        cells.push({ row: r, col: c });
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (cells.length >= length) {
      return cells.sort((a, b) => a.row - b.row || a.col - b.col);
    }
  }
  return null;
}

export const emptyGrid = <T>(rows: number, cols: number, fill: T): T[][] =>
  Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
