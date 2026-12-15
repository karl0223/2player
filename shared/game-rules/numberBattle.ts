import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishByScore, ok, shuffle, type GameModule } from './common';

export const NB_CARDS = 9;

export interface NumberBattleState extends BaseGameState {
  /** Prize order (secret except the current and past ones). */
  prizes: number[];
  round: number;
  hands: [number[], number[]];
  /** Secret bids for this round. */
  bids: [number | null, number | null];
  /** Prize points carried over from tied rounds. */
  carry: number;
  history: { prize: number; bids: [number, number]; winner: PlayerIndex | null; points: number }[];
}

export interface NumberBattleView extends Omit<NumberBattleState, 'prizes' | 'bids' | 'hands'> {
  prize: number | null;
  prizesLeft: number;
  myHand: number[];
  opponentHand: number[];
  myBid: number | null;
  bidPlaced: [boolean, boolean];
}

export type NumberBattleMove = { card: number };

export const numberBattle: GameModule<NumberBattleState, NumberBattleView, NumberBattleMove> = {
  type: 'number-battle',
  moveSchema: z.object({ card: z.number().int().min(1).max(NB_CARDS) }).strict(),
  create(_o, starter, seed) {
    const s: NumberBattleState = {
      ...baseState(starter, null),
      rng: seed ?? 1,
      prizes: [],
      round: 0,
      hands: [Array.from({ length: NB_CARDS }, (_, i) => i + 1), Array.from({ length: NB_CARDS }, (_, i) => i + 1)],
      bids: [null, null],
      carry: 0,
      history: [],
    };
    s.prizes = shuffle(s, Array.from({ length: NB_CARDS }, (_, i) => i + 1));
    return s;
  },
  applyMove(prev, player, { card }) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.bids[player] !== null) return fail('You already played a card this round.');
    if (!prev.hands[player].includes(card)) return fail('You already used that card.');
    const s = clone(prev);
    s.bids[player] = card;
    s.hands[player] = s.hands[player].filter((c) => c !== card);
    if (s.bids[0] === null || s.bids[1] === null) return ok(s);
    const prize = s.prizes[s.round];
    const [a, b] = s.bids as [number, number];
    const pot = prize + s.carry;
    const winner: PlayerIndex | null = a === b ? null : a > b ? 0 : 1;
    if (winner === null) s.carry = pot;
    else {
      s.scores[winner] += pot;
      s.carry = 0;
    }
    s.history.push({ prize, bids: [a, b], winner, points: winner === null ? 0 : pot });
    s.bids = [null, null];
    s.round++;
    s.moveCount++;
    if (s.round >= NB_CARDS) return ok(finishByScore(s));
    return ok(s);
  },
  view(s, viewer) {
    const me = viewer ?? 0;
    const { prizes, bids, hands, ...rest } = s;
    return {
      ...rest,
      prize: s.finished ? null : prizes[s.round],
      prizesLeft: NB_CARDS - s.round,
      myHand: hands[me],
      opponentHand: hands[me === 0 ? 1 : 0],
      myBid: viewer === null ? null : bids[viewer],
      bidPlaced: [bids[0] !== null, bids[1] !== null],
    };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} points`,
};
