import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';

/** 24 points as [row, col] on a 7×7 grid. */
export const MORRIS_POINTS: [number, number][] = [
  [0, 0], [0, 3], [0, 6], [1, 1], [1, 3], [1, 5], [2, 2], [2, 3], [2, 4],
  [3, 0], [3, 1], [3, 2], [3, 4], [3, 5], [3, 6], [4, 2], [4, 3], [4, 4],
  [5, 1], [5, 3], [5, 5], [6, 0], [6, 3], [6, 6],
];
export const MORRIS_MILLS: [number, number, number][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
];
export const MORRIS_ADJ: number[][] = Array.from({ length: 24 }, () => []);
for (const [a, b, c] of MORRIS_MILLS) {
  MORRIS_ADJ[a].push(b);
  MORRIS_ADJ[b].push(a, c);
  MORRIS_ADJ[c].push(b);
}
export const MORRIS_PIECES = 9;
const DRAW_PLIES = 100;

export interface MorrisState extends BaseGameState {
  board: (PlayerIndex | null)[];
  toPlace: [number, number];
  /** The player to move must remove an opponent piece (just formed a mill). */
  removing: boolean;
  lastMill: number[] | null;
  lastMove: { from: number | null; to: number; removed?: number } | null;
  quietPlies: number;
}

export type MorrisMove = { type: 'place'; point: number } | { type: 'move'; from: number; to: number } | { type: 'remove'; point: number };

const piecesOf = (s: Pick<MorrisState, 'board'>, p: PlayerIndex) => s.board.filter((x) => x === p).length;
const millsAt = (board: (PlayerIndex | null)[], point: number, p: PlayerIndex) => MORRIS_MILLS.filter((m) => m.includes(point) && m.every((i) => board[i] === p));
const inMill = (board: (PlayerIndex | null)[], point: number) => board[point] !== null && millsAt(board, point, board[point]!).length > 0;

export function morrisCanFly(s: Pick<MorrisState, 'board' | 'toPlace'>, p: PlayerIndex) {
  return s.toPlace[p] === 0 && piecesOf(s, p) === 3;
}

/** Points the player may remove (pieces in mills are protected unless all are). */
export function morrisRemovable(board: (PlayerIndex | null)[], victim: PlayerIndex): number[] {
  const all = board.map((x, i) => (x === victim ? i : -1)).filter((i) => i >= 0);
  const free = all.filter((i) => !inMill(board, i));
  return free.length ? free : all;
}

export function morrisHasMove(s: Pick<MorrisState, 'board' | 'toPlace'>, p: PlayerIndex): boolean {
  if (s.toPlace[p] > 0) return s.board.some((x) => x === null);
  if (morrisCanFly(s, p)) return true;
  return s.board.some((x, i) => x === p && MORRIS_ADJ[i].some((j) => s.board[j] === null));
}

const pointSchema = z.number().int().min(0).max(23);

export const nineMensMorris: GameModule<MorrisState, MorrisState, MorrisMove> = {
  type: 'nine-mens-morris',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('place'), point: pointSchema }).strict(),
    z.object({ type: z.literal('move'), from: pointSchema, to: pointSchema }).strict(),
    z.object({ type: z.literal('remove'), point: pointSchema }).strict(),
  ]),
  create: (_o, starter) => ({
    ...baseState(starter),
    board: Array(24).fill(null),
    toPlace: [MORRIS_PIECES, MORRIS_PIECES],
    removing: false,
    lastMill: null,
    lastMove: null,
    quietPlies: 0,
  }),
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const s = clone(prev);
    const opp = other(player);

    if (s.removing) {
      if (move.type !== 'remove') return fail('You formed a mill – remove one of your opponent’s pieces.');
      if (!morrisRemovable(s.board, opp).includes(move.point)) return fail('You can’t remove that piece (pieces in a mill are protected).');
      s.board[move.point] = null;
      s.removing = false;
      s.scores[player]++;
      s.quietPlies = 0;
      if (s.lastMove) s.lastMove.removed = move.point;
    } else {
      let to: number;
      if (move.type === 'remove') return fail('Form a mill first.');
      if (move.type === 'place') {
        if (s.toPlace[player] === 0) return fail('All your pieces are placed – move one instead.');
        if (s.board[move.point] !== null) return fail('That point is taken.');
        s.board[move.point] = player;
        s.toPlace[player]--;
        to = move.point;
        s.lastMove = { from: null, to };
      } else {
        if (s.toPlace[player] > 0) return fail('Place all your pieces first.');
        if (s.board[move.from] !== player) return fail('Move one of your own pieces.');
        if (s.board[move.to] !== null) return fail('That point is taken.');
        if (!morrisCanFly(s, player) && !MORRIS_ADJ[move.from].includes(move.to)) return fail('Pieces move along a line to the next point.');
        s.board[move.from] = null;
        s.board[move.to] = player;
        to = move.to;
        s.lastMove = { from: move.from, to };
        s.quietPlies++;
      }
      s.moveCount++;
      const mills = millsAt(s.board, to, player);
      s.lastMill = mills.length ? mills[0] : null;
      if (mills.length) {
        s.removing = true;
        return ok(s); // same player removes next
      }
    }

    // Turn passes – check whether the opponent has lost.
    if (piecesOf(s, opp) + s.toPlace[opp] < 3) return ok(finishWith(s, player));
    if (!morrisHasMove(s, opp)) return ok(finishWith(s, player));
    if (s.quietPlies >= DRAW_PLIES) return ok(finishWith(s, null));
    s.turn = opp;
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => (s.draw ? 'Draw – no mills for 100 moves' : `${s.scores[s.winner!]} pieces removed`),
};
