import { z } from 'zod';
import type { BaseGameState, GameOptions, PlayerIndex } from '../types';
import { baseState, clone, emptyGrid, fail, finishByScore, ok, other, turnGuard, type Cell, type GameModule } from './common';

export const SOS_SIZES = { small: 5, medium: 6, large: 8 } as const;

export type SosLetter = 'S' | 'O';

export interface SosLine {
  from: Cell;
  to: Cell;
  player: PlayerIndex;
}

export interface SosState extends BaseGameState {
  size: number;
  board: (SosLetter | null)[][];
  /** Who placed each letter (for colouring). */
  owners: (PlayerIndex | null)[][];
  lines: SosLine[];
  lastMove: (Cell & { letter: SosLetter }) | null;
}

export type SosMove = { row: number; col: number; letter: SosLetter };

const ALL_DIRS: [number, number][] = [
  [0, 1], [1, 0], [1, 1], [1, -1],
];

/** Find every S-O-S that includes the cell (row, col). */
export function findSosThrough(board: (SosLetter | null)[][], row: number, col: number): { from: Cell; to: Cell }[] {
  const n = board.length;
  const at = (r: number, c: number) => (r >= 0 && c >= 0 && r < n && c < n ? board[r][c] : null);
  const found: { from: Cell; to: Cell }[] = [];
  const letter = board[row][col];
  for (const [dr, dc] of ALL_DIRS) {
    if (letter === 'O') {
      if (at(row - dr, col - dc) === 'S' && at(row + dr, col + dc) === 'S') {
        found.push({ from: { row: row - dr, col: col - dc }, to: { row: row + dr, col: col + dc } });
      }
    } else if (letter === 'S') {
      for (const sign of [1, -1]) {
        if (at(row + dr * sign, col + dc * sign) === 'O' && at(row + 2 * dr * sign, col + 2 * dc * sign) === 'S') {
          found.push({ from: { row, col }, to: { row: row + 2 * dr * sign, col: col + 2 * dc * sign } });
        }
      }
    }
  }
  return found;
}

export const sos: GameModule<SosState, SosState, SosMove> = {
  type: 'sos',
  moveSchema: z
    .object({ row: z.number().int().min(0).max(20), col: z.number().int().min(0).max(20), letter: z.enum(['S', 'O']) })
    .strict(),
  create(options: GameOptions, starter) {
    const size = SOS_SIZES[options.size ?? 'medium'];
    return {
      ...baseState(starter),
      size,
      board: emptyGrid<SosLetter | null>(size, size, null),
      owners: emptyGrid<PlayerIndex | null>(size, size, null),
      lines: [],
      lastMove: null,
    };
  },
  applyMove(prev, player, { row, col, letter }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (row >= prev.size || col >= prev.size) return fail('That cell is outside the board.');
    if (prev.board[row][col] !== null) return fail('That cell is already filled.');
    const state = clone(prev);
    state.board[row][col] = letter;
    state.owners[row][col] = player;
    state.moveCount++;
    state.lastMove = { row, col, letter };
    const made = findSosThrough(state.board, row, col);
    for (const l of made) state.lines.push({ ...l, player });
    state.scores[player] += made.length;
    if (state.moveCount >= state.size * state.size) return ok(finishByScore(state));
    // Scoring grants another turn.
    state.turn = made.length > 0 ? player : other(player);
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} SOS`,
};
