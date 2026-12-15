import type { DotsRaceMove, DotsRaceState } from '../../game-rules';
import { myTurnDelay } from '../common';
import type { GameAI } from '../types';

/** Pure luck: the only decision is to roll. Difficulty has no effect. */
export const dotsRaceAI: GameAI<DotsRaceState, DotsRaceMove> = {
  difficultyMatters: false,
  delay: myTurnDelay,
  choose: ({ view, me }) => (view.turn === me && !view.finished ? { type: 'roll' } : null),
};
