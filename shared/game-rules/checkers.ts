import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type Cell, type GameModule } from './common';

export const CHECKERS_SIZE = 8;
/** Draw after this many plies without a capture or a man moving. */
export const CHECKERS_DRAW_PLIES = 80;

export interface CheckersPiece {
  p: PlayerIndex;
  king: boolean;
}

export interface CheckersState extends BaseGameState {
  /** Player 1 starts at the bottom (rows 5–7) moving up; Player 2 at the top. */
  board: (CheckersPiece | null)[][];
  /** During a multi-jump, the piece that must keep jumping. */
  mustContinue: Cell | null;
  lastMove: { from: Cell; to: Cell; captured: Cell | null } | null;
  quietPlies: number;
}

export type CheckersMove = { from: Cell; to: Cell };
export interface CheckersStep {
  from: Cell;
  to: Cell;
  capture: Cell | null;
}

const inB = (r: number, c: number) => r >= 0 && c >= 0 && r < CHECKERS_SIZE && c < CHECKERS_SIZE;
const forward = (p: PlayerIndex) => (p === 0 ? -1 : 1);

function pieceSteps(board: (CheckersPiece | null)[][], r: number, c: number): { moves: CheckersStep[]; jumps: CheckersStep[] } {
  const piece = board[r][c]!;
  const dirs = piece.king ? [-1, 1] : [forward(piece.p)];
  const moves: CheckersStep[] = [];
  const jumps: CheckersStep[] = [];
  for (const dr of dirs) {
    for (const dc of [-1, 1]) {
      const r1 = r + dr;
      const c1 = c + dc;
      if (!inB(r1, c1)) continue;
      const target = board[r1][c1];
      if (!target) moves.push({ from: { row: r, col: c }, to: { row: r1, col: c1 }, capture: null });
      else if (target.p !== piece.p) {
        const r2 = r1 + dr;
        const c2 = c1 + dc;
        if (inB(r2, c2) && !board[r2][c2]) jumps.push({ from: { row: r, col: c }, to: { row: r2, col: c2 }, capture: { row: r1, col: c1 } });
      }
    }
  }
  return { moves, jumps };
}

/** All legal steps for the player to move (captures are mandatory). */
export function checkersLegal(state: Pick<CheckersState, 'board' | 'mustContinue'>, p: PlayerIndex): CheckersStep[] {
  if (state.mustContinue) return pieceSteps(state.board, state.mustContinue.row, state.mustContinue.col).jumps;
  const moves: CheckersStep[] = [];
  const jumps: CheckersStep[] = [];
  for (let r = 0; r < CHECKERS_SIZE; r++)
    for (let c = 0; c < CHECKERS_SIZE; c++)
      if (state.board[r][c]?.p === p) {
        const s = pieceSteps(state.board, r, c);
        moves.push(...s.moves);
        jumps.push(...s.jumps);
      }
  return jumps.length ? jumps : moves;
}

const cellSchema = z.object({ row: z.number().int().min(0).max(7), col: z.number().int().min(0).max(7) }).strict();

export const checkers: GameModule<CheckersState, CheckersState, CheckersMove> = {
  type: 'checkers',
  moveSchema: z.object({ from: cellSchema, to: cellSchema }).strict(),
  create(_o, starter) {
    const board: (CheckersPiece | null)[][] = Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => ((r + c) % 2 === 1 ? (r <= 2 ? { p: 1, king: false } : r >= 5 ? { p: 0, king: false } : null) : null)),
    ) as (CheckersPiece | null)[][];
    return { ...baseState(starter), board, mustContinue: null, lastMove: null, quietPlies: 0 };
  },
  applyMove(prev, player, { from, to }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const legal = checkersLegal(prev, player);
    const step = legal.find((m) => m.from.row === from.row && m.from.col === from.col && m.to.row === to.row && m.to.col === to.col);
    if (!step) {
      if (legal.some((m) => m.capture)) return fail(prev.mustContinue ? 'Keep jumping with the same piece.' : 'A capture is available – you must jump.');
      return fail('That move is not allowed.');
    }
    const s = clone(prev);
    const piece = s.board[from.row][from.col]!;
    s.board[from.row][from.col] = null;
    s.board[to.row][to.col] = piece;
    if (step.capture) {
      s.board[step.capture.row][step.capture.col] = null;
      s.scores[player]++;
    }
    const promoted = !piece.king && to.row === (player === 0 ? 0 : 7);
    if (promoted) piece.king = true;
    s.quietPlies = step.capture || !piece.king || promoted ? 0 : s.quietPlies + 1;
    s.lastMove = { from, to, captured: step.capture };
    s.moveCount++;
    // Multi-jump: the same piece continues unless it was just crowned.
    if (step.capture && !promoted && pieceSteps(s.board, to.row, to.col).jumps.length) {
      s.mustContinue = { ...to };
      return ok(s);
    }
    s.mustContinue = null;
    const next = other(player);
    if (!checkersLegal(s, next).length) return ok(finishWith(s, player));
    if (s.quietPlies >= CHECKERS_DRAW_PLIES) return ok(finishWith(s, null));
    s.turn = next;
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw – no progress' : `${s.scores[s.winner!]} pieces captured`),
};
