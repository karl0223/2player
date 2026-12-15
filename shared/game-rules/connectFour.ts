import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, emptyGrid, fail, findLineThrough, finishWith, ok, other, turnGuard, type Cell, type GameModule } from './common';

export const C4_ROWS = 6;
export const C4_COLS = 7;

export interface ConnectFourState extends BaseGameState {
  /** board[row][col]; row 0 is the top. */
  board: (PlayerIndex | null)[][];
  winningLine: Cell[] | null;
  lastMove: Cell | null;
}

export type ConnectFourMove = { column: number };

export const connectFour: GameModule<ConnectFourState, ConnectFourState, ConnectFourMove> = {
  type: 'connect-four',
  moveSchema: z.object({ column: z.number().int().min(0).max(C4_COLS - 1) }).strict(),
  create: (_o, starter) => ({
    ...baseState(starter),
    board: emptyGrid<PlayerIndex | null>(C4_ROWS, C4_COLS, null),
    winningLine: null,
    lastMove: null,
  }),
  applyMove(prev, player, { column }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    let row = -1;
    for (let r = C4_ROWS - 1; r >= 0; r--) {
      if (prev.board[r][column] === null) {
        row = r;
        break;
      }
    }
    if (row === -1) return fail('That column is full.');
    const state = clone(prev);
    state.board[row][column] = player;
    state.moveCount++;
    state.lastMove = { row, col: column };
    const line = findLineThrough(state.board, row, column, 4);
    if (line) {
      state.winningLine = line;
      state.scores[player] = 1;
      return ok(finishWith(state, player));
    }
    if (state.moveCount >= C4_ROWS * C4_COLS) return ok(finishWith(state, null));
    state.turn = other(player);
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw – board full' : `Connected four in ${s.moveCount} moves`),
};
