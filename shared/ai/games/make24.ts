import { solve24, type Make24Move, type Make24State } from '../../game-rules';
import { planDue, plannedDelay } from '../common';
import { byDifficulty } from '../difficulty';
import type { GameAI } from '../types';

/** Solves the public numbers; difficulty sets how long it "takes" so a quick human can win. */
export const make24AI: GameAI<Make24State, Make24Move> = {
  delay({ view, me, difficulty, random, memory }) {
    if (view.finished) return null;
    if (view.skipVotes[me === 0 ? 1 : 0] && !view.skipVotes[me]) return 1200; // agree to skip
    const [lo, hi] = byDifficulty(difficulty, [24_000, 40_000], [12_000, 22_000], [5_000, 10_000]);
    return plannedDelay(memory, `solve:${view.round}`, () => lo + random() * (hi - lo));
  },
  choose({ view, me, memory }) {
    if (view.skipVotes[me === 0 ? 1 : 0] && !view.skipVotes[me]) return { type: 'skip' };
    if (!planDue(memory, `solve:${view.round}`)) return null;
    const answer = solve24(view.numbers);
    return answer ? { type: 'solve', expression: answer.replace(/×/g, '*').replace(/÷/g, '/') } : { type: 'skip' };
  },
};
