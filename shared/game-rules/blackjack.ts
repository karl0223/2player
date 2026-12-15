import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { standardDeck, type PlayingCard } from './cards';
import { baseState, clone, fail, finishWith, ok, shuffle, type GameModule } from './common';

export const BJ_TARGET_WINS = 3;

export interface BlackjackState extends BaseGameState {
  round: number;
  deck: PlayingCard[];
  hands: [PlayingCard[], PlayingCard[]];
  status: ['playing' | 'stood' | 'bust', 'playing' | 'stood' | 'bust'];
  last: { hands: [PlayingCard[], PlayingCard[]]; totals: [number, number]; winner: PlayerIndex | null } | null;
}

export interface BlackjackView extends Omit<BlackjackState, 'deck' | 'hands'> {
  /** Your own cards; the opponent's first card is hidden (null) until the round ends. */
  hands: [(PlayingCard | null)[], (PlayingCard | null)[]];
  totals: [number | null, number | null];
}

export type BlackjackMove = { type: 'hit' } | { type: 'stand' };

export function handTotal(cards: PlayingCard[]): number {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 14) {
      aces++;
      total += 11;
    } else total += Math.min(10, c.rank);
  }
  while (total > 21 && aces--) total -= 10;
  return total;
}

const natural = (cards: PlayingCard[]) => cards.length === 2 && handTotal(cards) === 21;

function deal(s: BlackjackState) {
  s.deck = shuffle(s, standardDeck());
  s.hands = [[s.deck.pop()!, s.deck.pop()!], [s.deck.pop()!, s.deck.pop()!]];
  s.status = ['playing', 'playing'];
  // A natural 21 stands automatically.
  ([0, 1] as PlayerIndex[]).forEach((p) => natural(s.hands[p]) && (s.status[p] = 'stood'));
}

function resolve(s: BlackjackState): BlackjackState {
  const t: [number, number] = [handTotal(s.hands[0]), handTotal(s.hands[1])];
  const bust = [t[0] > 21, t[1] > 21];
  let winner: PlayerIndex | null;
  if (bust[0] && bust[1]) winner = null;
  else if (bust[0]) winner = 1;
  else if (bust[1]) winner = 0;
  else if (t[0] !== t[1]) winner = t[0] > t[1] ? 0 : 1;
  else if (natural(s.hands[0]) !== natural(s.hands[1])) winner = natural(s.hands[0]) ? 0 : 1;
  else winner = null;
  if (winner !== null) s.scores[winner]++;
  s.last = { hands: [s.hands[0], s.hands[1]], totals: t, winner };
  if (winner !== null && s.scores[winner] >= BJ_TARGET_WINS) return finishWith(s, winner);
  s.round++;
  deal(s);
  if (s.status[0] !== 'playing' && s.status[1] !== 'playing') return resolve(s);
  return s;
}

export const blackjack: GameModule<BlackjackState, BlackjackView, BlackjackMove> = {
  type: 'blackjack',
  moveSchema: z.discriminatedUnion('type', [z.object({ type: z.literal('hit') }).strict(), z.object({ type: z.literal('stand') }).strict()]),
  create(_o, starter, seed) {
    const s: BlackjackState = { ...baseState(starter, null), rng: seed ?? 1, round: 1, deck: [], hands: [[], []], status: ['playing', 'playing'], last: null };
    deal(s);
    return s.status[0] !== 'playing' && s.status[1] !== 'playing' ? resolve(s) : s;
  },
  applyMove(prev, player, move) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.status[player] !== 'playing') return fail('You’re done this round – waiting for your rival.');
    const s = clone(prev);
    s.moveCount++;
    if (move.type === 'hit') {
      s.hands[player].push(s.deck.pop()!);
      const t = handTotal(s.hands[player]);
      if (t > 21) s.status[player] = 'bust';
      else if (t === 21) s.status[player] = 'stood';
    } else s.status[player] = 'stood';
    if (s.status[0] !== 'playing' && s.status[1] !== 'playing') return ok(resolve(s));
    return ok(s);
  },
  view(s, viewer) {
    const { deck: _deck, hands, ...rest } = s;
    const vis = (p: PlayerIndex) => (viewer === p || s.finished ? hands[p] : [null, ...hands[p].slice(1)]);
    return {
      ...rest,
      hands: [vis(0), vis(1)],
      totals: [viewer === 0 || s.finished ? handTotal(hands[0]) : null, viewer === 1 || s.finished ? handTotal(hands[1]) : null],
    };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} rounds`,
};
