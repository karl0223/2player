import { handTotal, type BlackjackMove, type BlackjackView, type PlayingCard } from '../../game-rules';
import type { GameAI } from '../types';

/** Decides from its own cards and only the opponent's face-up cards. */
export const blackjackAI: GameAI<BlackjackView, BlackjackMove> = {
  delay: ({ view, me, random }) => (view.finished || view.status[me] !== 'playing' ? null : 900 + random() * 700),
  choose({ view, me, difficulty, random }) {
    if (view.status[me] !== 'playing') return null;
    const mine = handTotal(view.hands[me] as PlayingCard[]);
    const opp = me === 0 ? 1 : 0;
    if (difficulty === 'easy') return mine < 13 || (mine < 16 && random() < 0.4) ? { type: 'hit' } : { type: 'stand' };
    if (difficulty === 'medium') return mine < 17 ? { type: 'hit' } : { type: 'stand' };
    // Hard: dealer-style base, adjusted to what the opponent is visibly showing.
    if (view.status[opp] === 'bust') return { type: 'stand' };
    const visible = (view.hands[opp] as (PlayingCard | null)[]).filter((c): c is PlayingCard => c !== null);
    const oppEstimate = handTotal(visible) + 7; // average hidden card ≈ 7
    if (view.status[opp] === 'stood' && mine <= 21 && mine < Math.min(21, oppEstimate) && mine <= 17) return { type: 'hit' };
    if (mine <= 11) return { type: 'hit' };
    if (mine >= 17) return { type: 'stand' };
    return oppEstimate >= 18 && mine < 16 ? { type: 'hit' } : mine <= 13 ? { type: 'hit' } : { type: 'stand' };
  },
};
