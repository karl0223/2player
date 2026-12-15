import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, emptyGrid, fail, finishByScore, ok, other, turnGuard, type Cell, type GameModule } from './common';

export const REVERSI_SIZE = 8;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const;

export interface ReversiState extends BaseGameState {
  board: (PlayerIndex | null)[][];
  /** The starter plays black. */
  black: PlayerIndex;
  lastMove: Cell | null;
  flipped: Cell[];
  /** Set when a player had no legal move and was skipped. */
  skipped: PlayerIndex | null;
}

export type ReversiMove = { row: number; col: number };

/** Discs that would flip if `p` played at (r, c). Empty = illegal. */
export function reversiFlips(board: (PlayerIndex | null)[][], r: number, c: number, p: PlayerIndex): Cell[] {
  if (board[r][c] !== null) return [];
  const flips: Cell[] = [];
  for (const [dr, dc] of DIRS) {
    const line: Cell[] = [];
    let rr = r + dr;
    let cc = c + dc;
    while (rr >= 0 && cc >= 0 && rr < REVERSI_SIZE && cc < REVERSI_SIZE && board[rr][cc] === other(p)) {
      line.push({ row: rr, col: cc });
      rr += dr;
      cc += dc;
    }
    if (line.length && rr >= 0 && cc >= 0 && rr < REVERSI_SIZE && cc < REVERSI_SIZE && board[rr][cc] === p) flips.push(...line);
  }
  return flips;
}

export function reversiMoves(board: (PlayerIndex | null)[][], p: PlayerIndex): Cell[] {
  const moves: Cell[] = [];
  for (let r = 0; r < REVERSI_SIZE; r++) for (let c = 0; c < REVERSI_SIZE; c++) if (reversiFlips(board, r, c, p).length) moves.push({ row: r, col: c });
  return moves;
}

const count = (board: (PlayerIndex | null)[][], p: PlayerIndex) => board.flat().filter((x) => x === p).length;

export const reversi: GameModule<ReversiState, ReversiState, ReversiMove> = {
  type: 'reversi',
  moveSchema: z.object({ row: z.number().int().min(0).max(7), col: z.number().int().min(0).max(7) }).strict(),
  create(_o, starter) {
    const board = emptyGrid<PlayerIndex | null>(REVERSI_SIZE, REVERSI_SIZE, null);
    const white = other(starter);
    board[3][3] = white;
    board[4][4] = white;
    board[3][4] = starter;
    board[4][3] = starter;
    return { ...baseState(starter), board, black: starter, lastMove: null, flipped: [], skipped: null, scores: [2, 2] };
  },
  applyMove(prev, player, { row, col }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const flips = reversiFlips(prev.board, row, col, player);
    if (!flips.length) return fail('That move doesn’t outflank any discs.');
    const s = clone(prev);
    s.board[row][col] = player;
    for (const f of flips) s.board[f.row][f.col] = player;
    s.lastMove = { row, col };
    s.flipped = flips;
    s.moveCount++;
    s.scores = [count(s.board, 0), count(s.board, 1)];
    s.skipped = null;
    const next = other(player);
    if (reversiMoves(s.board, next).length) s.turn = next;
    else if (reversiMoves(s.board, player).length) {
      s.turn = player;
      s.skipped = next;
    } else return ok(finishByScore(s));
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} discs`,
};
