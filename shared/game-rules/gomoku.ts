import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, emptyGrid, fail, findLineThrough, finishWith, ok, other, turnGuard, type Cell, type GameModule } from './common';

export const GOMOKU_SIZE = 15;

export interface GomokuState extends BaseGameState {
  board: (PlayerIndex | null)[][];
  /** The starter plays black. */
  black: PlayerIndex;
  winningLine: Cell[] | null;
  lastMove: Cell | null;
}

export type GomokuMove = { row: number; col: number };

export const gomoku: GameModule<GomokuState, GomokuState, GomokuMove> = {
  type: 'gomoku',
  moveSchema: z
    .object({ row: z.number().int().min(0).max(GOMOKU_SIZE - 1), col: z.number().int().min(0).max(GOMOKU_SIZE - 1) })
    .strict(),
  create: (_o, starter) => ({
    ...baseState(starter),
    board: emptyGrid<PlayerIndex | null>(GOMOKU_SIZE, GOMOKU_SIZE, null),
    black: starter,
    winningLine: null,
    lastMove: null,
  }),
  applyMove(prev, player, { row, col }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (prev.board[row][col] !== null) return fail('That point is already occupied.');
    const state = clone(prev);
    state.board[row][col] = player;
    state.moveCount++;
    state.lastMove = { row, col };
    const line = findLineThrough(state.board, row, col, 5);
    if (line) {
      state.winningLine = line;
      state.scores[player] = 1;
      return ok(finishWith(state, player));
    }
    if (state.moveCount >= GOMOKU_SIZE * GOMOKU_SIZE) return ok(finishWith(state, null));
    state.turn = other(player);
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw – board full' : `Five in a row after ${s.moveCount} stones`),
};
