import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';

export interface TicTacToeState extends BaseGameState {
  board: (PlayerIndex | null)[]; // 9 cells, row-major
  winningLine: number[] | null;
  lastMove: number | null;
}

export type TicTacToeMove = { cell: number };

export const TIC_TAC_TOE_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

/** Player 1 is always X, Player 2 is always O. The starter alternates between matches. */
export const ticTacToeSymbol = (p: PlayerIndex) => (p === 0 ? 'X' : 'O');

export const ticTacToe: GameModule<TicTacToeState, TicTacToeState, TicTacToeMove> = {
  type: 'tic-tac-toe',
  moveSchema: z.object({ cell: z.number().int().min(0).max(8) }).strict(),
  create: (_options, starter) => ({ ...baseState(starter), board: Array(9).fill(null), winningLine: null, lastMove: null }),
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (prev.board[move.cell] !== null) return fail('That square is already taken.');
    const state = clone(prev);
    state.board[move.cell] = player;
    state.moveCount++;
    state.lastMove = move.cell;
    const line = TIC_TAC_TOE_LINES.find((l) => l.every((i) => state.board[i] === player));
    if (line) {
      state.winningLine = line;
      state.scores[player] = 1;
      return ok(finishWith(state, player));
    }
    if (state.board.every((c) => c !== null)) return ok(finishWith(state, null));
    state.turn = other(player);
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw – board full' : `Three in a row as ${ticTacToeSymbol(s.winner as PlayerIndex)}`),
};

