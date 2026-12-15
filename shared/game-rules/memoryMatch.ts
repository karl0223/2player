import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishByScore, ok, other, shuffle, turnGuard, type GameModule } from './common';

export const MEMORY_SYMBOLS = ['🦊', '🐙', '🦄', '🐸', '🐝', '🦉', '🐢', '🦀', '🐳', '🦜', '🐼', '🦔'];
export const MEMORY_CARDS = MEMORY_SYMBOLS.length * 2;

export interface MemoryState extends BaseGameState {
  /** Secret layout: symbol index per card. */
  cards: number[];
  matchedBy: (PlayerIndex | null)[];
  /** Cards flipped this turn (0–1). */
  faceUp: number[];
  /** Last mismatched pair, visible until the next flip. */
  lastMismatch: [number, number] | null;
  lastMatch: [number, number] | null;
}

export interface MemoryView extends Omit<MemoryState, 'cards'> {
  /** Symbol for visible cards, null for face-down ones. */
  cards: (string | null)[];
}

export type MemoryMove = { card: number };

export const memoryMatch: GameModule<MemoryState, MemoryView, MemoryMove> = {
  type: 'memory-match',
  moveSchema: z.object({ card: z.number().int().min(0).max(MEMORY_CARDS - 1) }).strict(),
  create(_o, starter, seed) {
    const s: MemoryState = { ...baseState(starter), rng: seed ?? 1, cards: [], matchedBy: Array(MEMORY_CARDS).fill(null), faceUp: [], lastMismatch: null, lastMatch: null };
    s.cards = shuffle(s, MEMORY_SYMBOLS.flatMap((_, i) => [i, i]));
    return s;
  },
  applyMove(prev, player, { card }) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (prev.matchedBy[card] !== null) return fail('That pair is already found.');
    if (prev.faceUp.includes(card)) return fail('That card is already face up.');
    const s = clone(prev);
    s.lastMismatch = null;
    s.lastMatch = null;
    s.moveCount++;
    if (s.faceUp.length === 0) {
      s.faceUp = [card];
      return ok(s);
    }
    const first = s.faceUp[0];
    s.faceUp = [];
    if (s.cards[first] === s.cards[card]) {
      s.matchedBy[first] = player;
      s.matchedBy[card] = player;
      s.scores[player]++;
      s.lastMatch = [first, card];
      if (s.matchedBy.every((m) => m !== null)) return ok(finishByScore(s));
      return ok(s); // another go
    }
    s.lastMismatch = [first, card];
    s.turn = other(player);
    return ok(s);
  },
  view(s) {
    const visible = (i: number) => s.finished || s.matchedBy[i] !== null || s.faceUp.includes(i) || (s.lastMismatch?.includes(i) ?? false);
    return { ...s, cards: s.cards.map((sym, i) => (visible(i) ? MEMORY_SYMBOLS[sym] : null)) };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} pairs`,
};
