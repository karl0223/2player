import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';
import { TIC_TAC_TOE_LINES } from './ticTacToe';

export interface UltimateState extends BaseGameState {
  /** boards[b][c]: board b (0–8), cell c (0–8). */
  boards: (PlayerIndex | null)[][];
  /** Owner of each small board; 'draw' when full with no winner. */
  small: (PlayerIndex | 'draw' | null)[];
  /** Board the next player must play in, or null for any. */
  active: number | null;
  lastMove: { board: number; cell: number } | null;
  winningLine: number[] | null;
}

export type UltimateMove = { board: number; cell: number };

const lineWinner = (cells: (PlayerIndex | 'draw' | null)[]) => {
  const line = TIC_TAC_TOE_LINES.find((l) => cells[l[0]] !== null && cells[l[0]] !== 'draw' && l.every((i) => cells[i] === cells[l[0]]));
  return line ? { p: cells[line[0]] as PlayerIndex, line } : null;
};

export const ultimateTicTacToe: GameModule<UltimateState, UltimateState, UltimateMove> = {
  type: 'ultimate-tic-tac-toe',
  moveSchema: z.object({ board: z.number().int().min(0).max(8), cell: z.number().int().min(0).max(8) }).strict(),
  create: (_o, starter) => ({
    ...baseState(starter),
    boards: Array.from({ length: 9 }, () => Array(9).fill(null)),
    small: Array(9).fill(null),
    active: null,
    lastMove: null,
    winningLine: null,
  }),
  applyMove(prev, player, { board, cell }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (prev.active !== null && prev.active !== board) return fail(`You must play in the highlighted board.`);
    if (prev.small[board] !== null) return fail('That board is already decided.');
    if (prev.boards[board][cell] !== null) return fail('That square is taken.');
    const s = clone(prev);
    s.boards[board][cell] = player;
    s.lastMove = { board, cell };
    s.moveCount++;
    const w = lineWinner(s.boards[board]);
    if (w) {
      s.small[board] = player;
      s.scores[player]++;
    } else if (s.boards[board].every((c) => c !== null)) s.small[board] = 'draw';
    const big = lineWinner(s.small);
    if (big) {
      s.winningLine = big.line;
      return ok(finishWith(s, big.p));
    }
    if (s.small.every((x) => x !== null)) return ok(finishWith(s, null));
    s.active = s.small[cell] === null ? cell : null;
    s.turn = other(player);
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw' : `${s.scores[0]} – ${s.scores[1]} boards`),
};
