import { bullsAndCows, CB_LENGTH, type CodebreakerMove, type CodebreakerView } from '../../game-rules';
import { turnDelay } from '../difficulty';
import { pickOne, shuffled } from '../random';
import type { GameAI } from '../types';

const ALL: string[] = [];
for (let n = 0; n < 10000; n++) {
  const s = String(n).padStart(4, '0');
  if (new Set(s).size === CB_LENGTH) ALL.push(s);
}

export const codebreakerAI: GameAI<CodebreakerView, CodebreakerMove> = {
  delay(ctx) {
    const { view, me } = ctx;
    if (view.finished) return null;
    if (view.phase === 'setting') return view.ready[me] ? null : 800;
    return view.turn === me ? turnDelay(ctx.difficulty, ctx.random) + 200 : null;
  },
  choose({ view, me, difficulty, random }) {
    if (view.phase === 'setting') return view.ready[me] ? null : { type: 'secret', code: shuffled(random, '0123456789'.split('')).slice(0, 4).join('') };
    // Uses only its own guesses and their bulls/cows feedback.
    const mine = view.guesses[me];
    const tried = new Set(mine.map((g) => g.code));
    const considered = difficulty === 'medium' ? mine.slice(-2) : difficulty === 'easy' ? mine.slice(-1) : mine;
    const pool = ALL.filter((c) => !tried.has(c) && considered.every((g) => {
      const r = bullsAndCows(c, g.code);
      return r.bulls === g.bulls && r.cows === g.cows;
    }));
    return { type: 'guess', code: pickOne(random, pool.length ? pool : ALL.filter((c) => !tried.has(c))) };
  },
};
