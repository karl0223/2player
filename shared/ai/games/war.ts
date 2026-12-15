import type { WarMove, WarView } from '../../game-rules';
import type { GameAI } from '../types';

/** War has no decisions: the AI simply flips when you do. */
export const warAI: GameAI<WarView, WarMove> = {
  difficultyMatters: false,
  delay: ({ view, me, random }) => (view.finished || view.ready[me] ? null : view.ready[me === 0 ? 1 : 0] ? 350 + random() * 400 : 2500 + random() * 1500),
  choose: ({ view, me }) => (view.ready[me] || view.finished ? null : { type: 'flip' }),
};
