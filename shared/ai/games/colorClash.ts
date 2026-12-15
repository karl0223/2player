import { CLASH_COLORS, clashPlayable, type ClashCard, type ClashColor, type ColorClashMove, type ColorClashView } from '../../game-rules';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

/** Colour we hold most of (for wild cards). */
function bestColor(hand: ClashCard[], random: () => number): ClashColor {
  return argmax(random, CLASH_COLORS, (c) => hand.filter((h) => h.color === c).length + random() * 0.1)!;
}

export const colorClashAI: GameAI<ColorClashView, ColorClashMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    const hand = view.hand;
    const playable = hand.filter((c) => (view.drawnCard === null || c.id === view.drawnCard) && clashPlayable(c, view.top, view.color, hand));
    if (!playable.length) return view.drawnCard !== null ? { type: 'pass' } : { type: 'draw' };
    const oppCards = view.handSizes[me === 0 ? 1 : 0];
    let card: ClashCard;
    if (difficulty === 'easy') card = pickOne(random, playable);
    else {
      card = argmax(random, playable, (c) => {
        let v = 0;
        if (c.color === null) v -= difficulty === 'hard' ? 30 : 10; // save wilds for when they're needed
        if (c.kind === 'number') v += (c.value ?? 0) * 0.3; // shed high numbers
        if (c.kind === 'draw2' || c.kind === 'wild4') v += oppCards <= 3 ? 40 : difficulty === 'hard' ? 6 : 10;
        if (c.kind === 'skip' || c.kind === 'reverse') v += oppCards <= 2 ? 25 : 8; // extra turn
        if (c.color) v += hand.filter((h) => h.color === c.color).length * (difficulty === 'hard' ? 3 : 1.5); // stay in our strong colour
        if (difficulty === 'hard' && hand.length === 2 && c.kind !== 'number') v += 20; // finish with an action that keeps the turn
        return v;
      })!;
    }
    return card.color === null ? { type: 'play', card: card.id, color: bestColor(hand.filter((h) => h.id !== card.id), random) } : { type: 'play', card: card.id };
  },
};
