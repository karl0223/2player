import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, shuffle, turnGuard, type GameModule } from './common';

/** UNO-style card game for two players. */
export type ClashColor = 'red' | 'yellow' | 'green' | 'blue';
export const CLASH_COLORS: ClashColor[] = ['red', 'yellow', 'green', 'blue'];
export type ClashKind = 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface ClashCard {
  id: number;
  color: ClashColor | null;
  kind: ClashKind;
  value: number | null;
}

export interface ColorClashState extends BaseGameState {
  deck: ClashCard[];
  discard: ClashCard[];
  hands: [ClashCard[], ClashCard[]];
  color: ClashColor;
  /** Card drawn this turn that may be played immediately. */
  drawnCard: number | null;
  lastAction: { player: PlayerIndex; text: string } | null;
}

export interface ColorClashView extends Omit<ColorClashState, 'deck' | 'hands' | 'discard'> {
  top: ClashCard;
  hand: ClashCard[];
  handSizes: [number, number];
  deckSize: number;
}

export type ColorClashMove = { type: 'play'; card: number; color?: ClashColor } | { type: 'draw' } | { type: 'pass' };

export function buildClashDeck(): ClashCard[] {
  const cards: Omit<ClashCard, 'id'>[] = [];
  for (const color of CLASH_COLORS) {
    cards.push({ color, kind: 'number', value: 0 });
    for (let v = 1; v <= 9; v++) cards.push({ color, kind: 'number', value: v }, { color, kind: 'number', value: v });
    for (const kind of ['skip', 'reverse', 'draw2'] as ClashKind[]) cards.push({ color, kind, value: null }, { color, kind, value: null });
  }
  for (let i = 0; i < 4; i++) cards.push({ color: null, kind: 'wild', value: null }, { color: null, kind: 'wild4', value: null });
  return cards.map((c, id) => ({ ...c, id }));
}

export function clashPlayable(card: ClashCard, top: ClashCard, color: ClashColor, hand: ClashCard[]): boolean {
  if (card.kind === 'wild') return true;
  // Wild +4 only when you have no card of the current colour.
  if (card.kind === 'wild4') return !hand.some((c) => c.id !== card.id && c.color === color);
  if (card.color === color) return true;
  if (card.kind === 'number') return top.kind === 'number' && top.value === card.value;
  return card.kind === top.kind;
}

function draw(s: ColorClashState, p: PlayerIndex, n: number): ClashCard[] {
  const out: ClashCard[] = [];
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) {
      const top = s.discard.pop()!;
      s.deck = shuffle(s, s.discard);
      s.discard = [top];
      if (!s.deck.length) break;
    }
    const c = s.deck.pop()!;
    s.hands[p].push(c);
    out.push(c);
  }
  return out;
}

const label = (c: ClashCard) => (c.kind === 'number' ? `${c.color} ${c.value}` : c.kind === 'wild' ? 'Wild' : c.kind === 'wild4' ? 'Wild +4' : `${c.color} ${c.kind === 'draw2' ? '+2' : c.kind}`);

export const colorClash: GameModule<ColorClashState, ColorClashView, ColorClashMove> = {
  type: 'color-clash',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('play'), card: z.number().int().min(0).max(107), color: z.enum(['red', 'yellow', 'green', 'blue']).optional() }).strict(),
    z.object({ type: z.literal('draw') }).strict(),
    z.object({ type: z.literal('pass') }).strict(),
  ]),
  create(_o, starter, seed) {
    const s: ColorClashState = { ...baseState(starter), rng: seed ?? 1, deck: [], discard: [], hands: [[], []], color: 'red', drawnCard: null, lastAction: null };
    s.deck = shuffle(s, buildClashDeck());
    draw(s, 0, 7);
    draw(s, 1, 7);
    // First discard must be a number card.
    const idx = s.deck.findIndex((c) => c.kind === 'number');
    const first = s.deck.splice(idx, 1)[0];
    s.discard = [first];
    s.color = first.color!;
    s.scores = [7, 7];
    return s;
  },
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const s = clone(prev);
    const opp = other(player);
    const top = s.discard[s.discard.length - 1];
    if (move.type === 'draw') {
      if (s.drawnCard !== null) return fail('You already drew – play that card or pass.');
      const [c] = draw(s, player, 1);
      s.lastAction = { player, text: 'drew a card' };
      if (c && clashPlayable(c, top, s.color, s.hands[player])) s.drawnCard = c.id;
      else s.turn = opp;
    } else if (move.type === 'pass') {
      if (s.drawnCard === null) return fail('Draw a card before passing.');
      s.drawnCard = null;
      s.turn = opp;
      s.lastAction = { player, text: 'passed' };
    } else {
      const hand = s.hands[player];
      const card = hand.find((c) => c.id === move.card);
      if (!card) return fail('That card isn’t in your hand.');
      if (s.drawnCard !== null && card.id !== s.drawnCard) return fail('After drawing you may only play the drawn card.');
      if (!clashPlayable(card, top, s.color, hand)) return fail(card.kind === 'wild4' ? 'Wild +4 can only be played when you have no card of the current colour.' : 'That card doesn’t match.');
      if (!card.color && !move.color) return fail('Choose a colour for your wild card.');
      s.hands[player] = hand.filter((c) => c.id !== card.id);
      s.discard.push(card);
      s.color = card.color ?? move.color!;
      s.drawnCard = null;
      s.moveCount++;
      let text = `played ${label(card)}${card.color ? '' : ` → ${s.color}`}`;
      let again = false;
      if (card.kind === 'skip' || card.kind === 'reverse') again = true; // two players: both skip the opponent
      if (card.kind === 'draw2') {
        draw(s, opp, 2);
        again = true;
        text += ' · rival draws 2';
      }
      if (card.kind === 'wild4') {
        draw(s, opp, 4);
        again = true;
        text += ' · rival draws 4';
      }
      s.lastAction = { player, text };
      if (!s.hands[player].length) {
        s.scores = [s.hands[0].length, s.hands[1].length];
        return ok(finishWith(s, player));
      }
      s.turn = again ? player : opp;
    }
    s.scores = [s.hands[0].length, s.hands[1].length];
    return ok(s);
  },
  view(s, viewer) {
    const { deck, hands, discard, ...rest } = s;
    return { ...rest, top: discard[discard.length - 1], hand: viewer === null ? [] : hands[viewer], handSizes: [hands[0].length, hands[1].length], deckSize: deck.length };
  },
  summary: (s) => `Rival left with ${s.hands[other(s.winner!)].length} card${s.hands[other(s.winner!)].length === 1 ? '' : 's'}`,
};
