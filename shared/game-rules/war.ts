import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { standardDeck, type PlayingCard } from './cards';
import { baseState, clone, fail, finishWith, ok, shuffle, type GameModule } from './common';

export const WAR_MAX_BATTLES = 40;

export interface WarState extends BaseGameState {
  piles: [PlayingCard[], PlayingCard[]];
  ready: [boolean, boolean];
  battles: number;
  last: { cards: [PlayingCard, PlayingCard]; wars: number; winner: PlayerIndex | null; won: number } | null;
}

export interface WarView extends Omit<WarState, 'piles'> {
  counts: [number, number];
}

export type WarMove = { type: 'flip' };

export const war: GameModule<WarState, WarView, WarMove> = {
  type: 'war',
  moveSchema: z.object({ type: z.literal('flip') }).strict(),
  create(_o, starter, seed) {
    const s: WarState = { ...baseState(starter, null), rng: seed ?? 1, piles: [[], []], ready: [false, false], battles: 0, last: null };
    const deck = shuffle(s, standardDeck());
    s.piles = [deck.slice(0, 26), deck.slice(26)];
    s.scores = [26, 26];
    return s;
  },
  applyMove(prev, player) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.ready[player]) return fail('Waiting for your rival to flip.');
    const s = clone(prev);
    s.ready[player] = true;
    if (!s.ready[0] || !s.ready[1]) return ok(s);
    s.ready = [false, false];
    const pot: PlayingCard[] = [];
    let wars = 0;
    let winner: PlayerIndex | null = null;
    let faceUp: [PlayingCard, PlayingCard] | null = null;
    for (;;) {
      if (!s.piles[0].length || !s.piles[1].length) {
        winner = s.piles[0].length ? 0 : s.piles[1].length ? 1 : null;
        break;
      }
      const a = s.piles[0].shift()!;
      const b = s.piles[1].shift()!;
      pot.push(a, b);
      faceUp = [a, b];
      if (a.rank !== b.rank) {
        winner = a.rank > b.rank ? 0 : 1;
        break;
      }
      // War: three cards face down each (as many as they can spare, keeping one to flip).
      wars++;
      for (const p of [0, 1] as PlayerIndex[]) pot.push(...s.piles[p].splice(0, Math.min(3, Math.max(0, s.piles[p].length - 1))));
    }
    if (winner !== null) s.piles[winner].push(...shuffle(s, pot));
    s.battles++;
    s.moveCount++;
    if (faceUp) s.last = { cards: faceUp, wars, winner, won: pot.length };
    s.scores = [s.piles[0].length, s.piles[1].length];
    if (!s.piles[0].length || !s.piles[1].length) return ok(finishWith(s, s.piles[0].length ? 0 : 1));
    if (s.battles >= WAR_MAX_BATTLES) return ok(finishWith(s, s.scores[0] === s.scores[1] ? null : s.scores[0] > s.scores[1] ? 0 : 1));
    return ok(s);
  },
  view(s) {
    const { piles, ...rest } = s;
    return { ...rest, counts: [piles[0].length, piles[1].length] };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} cards after ${s.battles} battles`,
};
