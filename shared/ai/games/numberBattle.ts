import { NB_CARDS, type NumberBattleMove, type NumberBattleView } from '../../game-rules';
import { pickOne } from '../random';
import type { GameAI } from '../types';

/** Bids without ever seeing the opponent's pending card (it isn't in the view). */
export const numberBattleAI: GameAI<NumberBattleView, NumberBattleMove> = {
  delay: ({ view, me, random }) => (view.finished || view.bidPlaced[me] || view.prize === null ? null : 900 + random() * 1200),
  choose({ view, difficulty, random }) {
    const hand = [...view.myHand].sort((a, b) => a - b);
    if (!hand.length || view.prize === null) return null;
    if (difficulty === 'easy') return { card: pickOne(random, hand) };
    const value = view.prize + view.carry;
    if (difficulty === 'medium') {
      // Bid roughly what the prize is worth.
      const target = Math.max(1, Math.min(NB_CARDS, Math.round(value + (random() - 0.5) * 2)));
      return { card: hand.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a)) };
    }
    // Hard: rank-matching against the prizes still to come, plus beating the opponent's best card when it's worth it.
    const past = new Set(view.history.map((h) => h.prize));
    const prizesLeft = Array.from({ length: NB_CARDS }, (_, i) => i + 1).filter((p) => !past.has(p) && p !== view.prize);
    const rank = [...prizesLeft, value].sort((a, b) => a - b).indexOf(value) / Math.max(1, prizesLeft.length);
    let card = hand[Math.min(hand.length - 1, Math.round(rank * (hand.length - 1)))];
    const theirMax = Math.max(...view.opponentHand, 0);
    if (value >= 7 && hand.some((c) => c > theirMax)) card = hand.find((c) => c > theirMax)!; // guaranteed win, cheapest card
    else if (value <= 2) card = hand[0]; // dump the lowest card on cheap prizes
    return { card };
  },
};
