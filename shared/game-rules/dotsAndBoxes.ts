import { z } from 'zod';
import type { BaseGameState, GameOptions, PlayerIndex } from '../types';
import { baseState, clone, emptyGrid, fail, finishByScore, ok, other, turnGuard, type GameModule } from './common';

export const DOTS_SIZES = { small: 3, medium: 4, large: 6 } as const;

export interface DotsAndBoxesState extends BaseGameState {
  /** Number of boxes per side. Dots per side = size + 1. */
  size: number;
  /** horizontal[r][c]: line from dot (r,c) to (r,c+1). (size+1) x size */
  horizontal: (PlayerIndex | null)[][];
  /** vertical[r][c]: line from dot (r,c) to (r+1,c). size x (size+1) */
  vertical: (PlayerIndex | null)[][];
  /** Owner of each completed box. size x size */
  boxes: (PlayerIndex | null)[][];
  lastMove: DotsAndBoxesMove | null;
}

export type DotsAndBoxesMove = { orientation: 'h' | 'v'; row: number; col: number };

function boxComplete(s: DotsAndBoxesState, r: number, c: number) {
  return (
    s.horizontal[r][c] !== null && s.horizontal[r + 1][c] !== null && s.vertical[r][c] !== null && s.vertical[r][c + 1] !== null
  );
}

export const dotsAndBoxes: GameModule<DotsAndBoxesState, DotsAndBoxesState, DotsAndBoxesMove> = {
  type: 'dots-and-boxes',
  moveSchema: z
    .object({ orientation: z.enum(['h', 'v']), row: z.number().int().min(0).max(20), col: z.number().int().min(0).max(20) })
    .strict(),
  create(options: GameOptions, starter) {
    const size = DOTS_SIZES[options.size ?? 'medium'];
    return {
      ...baseState(starter),
      size,
      horizontal: emptyGrid<PlayerIndex | null>(size + 1, size, null),
      vertical: emptyGrid<PlayerIndex | null>(size, size + 1, null),
      boxes: emptyGrid<PlayerIndex | null>(size, size, null),
      lastMove: null,
    };
  },
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const { orientation, row, col } = move;
    const n = prev.size;
    const grid = orientation === 'h' ? prev.horizontal : prev.vertical;
    const inBounds = orientation === 'h' ? row <= n && col < n : row < n && col <= n;
    if (!inBounds) return fail('That line is outside the board.');
    if (grid[row][col] !== null) return fail('That line has already been drawn.');

    const state = clone(prev);
    (orientation === 'h' ? state.horizontal : state.vertical)[row][col] = player;
    state.moveCount++;
    state.lastMove = move;

    // Boxes adjacent to this line
    const candidates: [number, number][] =
      orientation === 'h'
        ? [[row - 1, col], [row, col]]
        : [[row, col - 1], [row, col]];
    let completed = 0;
    for (const [r, c] of candidates) {
      if (r < 0 || c < 0 || r >= n || c >= n) continue;
      if (state.boxes[r][c] === null && boxComplete(state, r, c)) {
        state.boxes[r][c] = player;
        completed++;
      }
    }
    state.scores[player] += completed;

    if (state.scores[0] + state.scores[1] === n * n) return ok(finishByScore(state));
    // Completing a box earns another turn.
    state.turn = completed > 0 ? player : other(player);
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} boxes`,
};
