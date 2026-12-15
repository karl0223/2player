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
  create(options: GameOptions, starter: PlayerIndex): S;
  /** Pure: never mutates `state`. */
  applyMove(state: S, player: PlayerIndex, move: M): MoveResult<S>;
  /** Per-player projection that strips secret information. `null` viewer = public/spectator. */
  view(state: S, viewer: PlayerIndex | null): V;
  /** Short human-readable result text for match history, e.g. "5 – 3". */
  summary(state: S): string;
}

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
