import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type Cell, type GameModule } from './common';

/** Gogo shogi (5×5). Player 1 sits at the bottom (row 4) and moves up. */
export const SHOGI_SIZE = 5;
export type ShogiType = 'K' | 'G' | 'S' | 'B' | 'R' | 'P';
export type HandType = Exclude<ShogiType, 'K'>;
export const HAND_TYPES: HandType[] = ['R', 'B', 'G', 'S', 'P'];
const PROMOTABLE: ShogiType[] = ['S', 'B', 'R', 'P'];
const MAX_PLIES = 300;

export interface ShogiPiece {
  t: ShogiType;
  p: PlayerIndex;
  promoted: boolean;
}

export interface MiniShogiState extends BaseGameState {
  board: (ShogiPiece | null)[][];
  hands: [Record<HandType, number>, Record<HandType, number>];
  lastMove: { from: Cell | null; to: Cell; captured: ShogiType | null; promoted: boolean } | null;
  inCheck: PlayerIndex | null;
}

export type MiniShogiMove =
  | { type: 'move'; from: Cell; to: Cell; promote: boolean }
  | { type: 'drop'; piece: HandType; to: Cell };

export interface ShogiAction {
  type: 'move' | 'drop';
  from?: Cell;
  piece?: HandType;
  to: Cell;
  /** Promotion options for this destination. */
  canPromote: boolean;
  mustPromote: boolean;
}

const inB = (r: number, c: number) => r >= 0 && c >= 0 && r < SHOGI_SIZE && c < SHOGI_SIZE;
const fwd = (p: PlayerIndex) => (p === 0 ? -1 : 1);
const lastRow = (p: PlayerIndex) => (p === 0 ? 0 : SHOGI_SIZE - 1);
const emptyHand = (): Record<HandType, number> => ({ R: 0, B: 0, G: 0, S: 0, P: 0 });

const GOLD = (f: number): [number, number][] => [[f, -1], [f, 0], [f, 1], [0, -1], [0, 1], [-f, 0]];
const KING: [number, number][] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Squares attacked/reachable by the piece at (r, c), ignoring own-king safety. */
function pieceTargets(board: (ShogiPiece | null)[][], r: number, c: number): Cell[] {
  const pc = board[r][c]!;
  const f = fwd(pc.p);
  const out: Cell[] = [];
  const step = (dr: number, dc: number) => {
    const rr = r + dr;
    const cc = c + dc;
    if (inB(rr, cc) && board[rr][cc]?.p !== pc.p) out.push({ row: rr, col: cc });
  };
  const slide = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr;
      let cc = c + dc;
      while (inB(rr, cc)) {
        if (board[rr][cc]) {
          if (board[rr][cc]!.p !== pc.p) out.push({ row: rr, col: cc });
          break;
        }
        out.push({ row: rr, col: cc });
        rr += dr;
        cc += dc;
      }
    }
  };
  switch (pc.t) {
    case 'K':
      KING.forEach(([a, b]) => step(a, b));
      break;
    case 'G':
      GOLD(f).forEach(([a, b]) => step(a, b));
      break;
    case 'S':
      if (pc.promoted) GOLD(f).forEach(([a, b]) => step(a, b));
      else [[f, -1], [f, 0], [f, 1], [-f, -1], [-f, 1]].forEach(([a, b]) => step(a, b));
      break;
    case 'P':
      if (pc.promoted) GOLD(f).forEach(([a, b]) => step(a, b));
      else step(f, 0);
      break;
    case 'B':
      slide(DIAG);
      if (pc.promoted) ORTH.forEach(([a, b]) => step(a, b));
      break;
    case 'R':
      slide(ORTH);
      if (pc.promoted) DIAG.forEach(([a, b]) => step(a, b));
      break;
  }
  return out;
}

function kingPos(board: (ShogiPiece | null)[][], p: PlayerIndex): Cell | null {
  for (let r = 0; r < SHOGI_SIZE; r++) for (let c = 0; c < SHOGI_SIZE; c++) if (board[r][c]?.t === 'K' && board[r][c]!.p === p) return { row: r, col: c };
  return null;
}

export function shogiInCheck(board: (ShogiPiece | null)[][], p: PlayerIndex): boolean {
  const k = kingPos(board, p);
  if (!k) return true;
  for (let r = 0; r < SHOGI_SIZE; r++)
    for (let c = 0; c < SHOGI_SIZE; c++)
      if (board[r][c] && board[r][c]!.p !== p && pieceTargets(board, r, c).some((t) => t.row === k.row && t.col === k.col)) return true;
  return false;
}

const copyBoard = (b: (ShogiPiece | null)[][]) => b.map((row) => row.map((x) => (x ? { ...x } : null)));

/** Legal actions for player p (own king never left in check). `checkDropMate` guards the pawn-drop-mate rule. */
export function shogiActions(state: Pick<MiniShogiState, 'board' | 'hands'>, p: PlayerIndex, checkDropMate = true): ShogiAction[] {
  const actions: ShogiAction[] = [];
  const { board } = state;
  for (let r = 0; r < SHOGI_SIZE; r++)
    for (let c = 0; c < SHOGI_SIZE; c++) {
      const pc = board[r][c];
      if (!pc || pc.p !== p) continue;
      for (const t of pieceTargets(board, r, c)) {
        const nb = copyBoard(board);
        nb[t.row][t.col] = nb[r][c];
        nb[r][c] = null;
        if (shogiInCheck(nb, p)) continue;
        const zone = r === lastRow(p) || t.row === lastRow(p);
        const canPromote = PROMOTABLE.includes(pc.t) && !pc.promoted && zone;
        const mustPromote = canPromote && pc.t === 'P' && t.row === lastRow(p);
        actions.push({ type: 'move', from: { row: r, col: c }, to: t, canPromote, mustPromote });
      }
    }
  const hand = state.hands[p];
  for (const piece of HAND_TYPES) {
    if (!hand[piece]) continue;
    for (let r = 0; r < SHOGI_SIZE; r++)
      for (let c = 0; c < SHOGI_SIZE; c++) {
        if (board[r][c]) continue;
        if (piece === 'P') {
          if (r === lastRow(p)) continue;
          // Nifu: no two unpromoted own pawns in a file.
          if (board.some((row) => row[c]?.t === 'P' && row[c]!.p === p && !row[c]!.promoted)) continue;
        }
        const nb = copyBoard(board);
        nb[r][c] = { t: piece, p, promoted: false };
        if (shogiInCheck(nb, p)) continue;
        if (piece === 'P' && checkDropMate && shogiInCheck(nb, other(p))) {
          const hands = [{ ...state.hands[0] }, { ...state.hands[1] }] as MiniShogiState['hands'];
          hands[p].P--;
          if (!shogiActions({ board: nb, hands }, other(p), false).length) continue; // uchifuzume
        }
        actions.push({ type: 'drop', piece, to: { row: r, col: c }, canPromote: false, mustPromote: false });
      }
  }
  return actions;
}

const cellSchema = z.object({ row: z.number().int().min(0).max(4), col: z.number().int().min(0).max(4) }).strict();

export const miniShogi: GameModule<MiniShogiState, MiniShogiState, MiniShogiMove> = {
  type: 'mini-shogi',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('move'), from: cellSchema, to: cellSchema, promote: z.boolean() }).strict(),
    z.object({ type: z.literal('drop'), piece: z.enum(['R', 'B', 'G', 'S', 'P']), to: cellSchema }).strict(),
  ]),
  create(_o, starter) {
    const board: (ShogiPiece | null)[][] = Array.from({ length: 5 }, () => Array(5).fill(null));
    const back1: ShogiType[] = ['K', 'G', 'S', 'B', 'R'];
    back1.forEach((t, c) => (board[4][c] = { t, p: 0, promoted: false }));
    board[3][0] = { t: 'P', p: 0, promoted: false };
    const back2: ShogiType[] = ['R', 'B', 'S', 'G', 'K'];
    back2.forEach((t, c) => (board[0][c] = { t, p: 1, promoted: false }));
    board[1][4] = { t: 'P', p: 1, promoted: false };
    return { ...baseState(starter), board, hands: [emptyHand(), emptyHand()], lastMove: null, inCheck: null };
  },
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const actions = shogiActions(prev, player);
    const s = clone(prev);
    if (move.type === 'move') {
      const a = actions.find((x) => x.type === 'move' && x.from!.row === move.from.row && x.from!.col === move.from.col && x.to.row === move.to.row && x.to.col === move.to.col);
      if (!a) return fail(prev.board[move.from.row][move.from.col]?.p === player ? 'That piece can’t move there (or it would leave your king in check).' : 'Move one of your own pieces.');
      if (move.promote && !a.canPromote) return fail('That piece can’t promote here.');
      const pc = s.board[move.from.row][move.from.col]!;
      const target = s.board[move.to.row][move.to.col];
      if (target) {
        s.hands[player][target.t as HandType]++;
        s.scores[player]++;
      }
      const promote = a.mustPromote || (move.promote && a.canPromote);
      if (promote) pc.promoted = true;
      s.board[move.to.row][move.to.col] = pc;
      s.board[move.from.row][move.from.col] = null;
      s.lastMove = { from: move.from, to: move.to, captured: target?.t ?? null, promoted: promote };
    } else {
      const a = actions.find((x) => x.type === 'drop' && x.piece === move.piece && x.to.row === move.to.row && x.to.col === move.to.col);
      if (!a) return fail('You can’t drop that piece there.');
      s.hands[player][move.piece]--;
      s.board[move.to.row][move.to.col] = { t: move.piece, p: player, promoted: false };
      s.lastMove = { from: null, to: move.to, captured: null, promoted: false };
    }
    s.moveCount++;
    const opp = other(player);
    s.inCheck = shogiInCheck(s.board, opp) ? opp : null;
    if (!shogiActions(s, opp).length) return ok(finishWith(s, player)); // checkmate (or no moves)
    if (s.moveCount >= MAX_PLIES) return ok(finishWith(s, null));
    s.turn = opp;
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw by move limit' : `Checkmate in ${s.moveCount} moves`),
};
