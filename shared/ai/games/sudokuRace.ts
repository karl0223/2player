import type { SudokuMove, SudokuView } from '../../game-rules';
import { planDue, plannedDelay } from '../common';
import { byDifficulty } from '../difficulty';
import { pickOne } from '../random';
import type { AiContext, GameAI } from '../types';

/** Backtracking solver working only from the public puzzle. */
export function solveSudoku(puzzle: number[]): number[] | null {
  const g = [...puzzle];
  const ok = (i: number, v: number) => {
    const r = Math.floor(i / 9);
    const c = i % 9;
    for (let k = 0; k < 9; k++) if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
    const br = r - (r % 3);
    const bc = c - (c % 3);
    for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) if (g[(br + dr) * 9 + bc + dc] === v) return false;
    return true;
  };
  const solve = (): boolean => {
    let best = -1;
    let bestOpts: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const opts = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => ok(i, v));
      if (!opts.length) return false;
      if (best === -1 || opts.length < bestOpts.length) {
        best = i;
        bestOpts = opts;
      }
    }
    if (best === -1) return true;
    for (const v of bestOpts) {
      g[best] = v;
      if (solve()) return true;
    }
    g[best] = 0;
    return false;
  };
  return solve() ? g : null;
}

const solution = (ctx: AiContext<SudokuView>) => ((ctx.memory.solution as number[] | null | undefined) ??= solveSudoku(ctx.view.puzzle));

export const sudokuRaceAI: GameAI<SudokuView, SudokuMove> = {
  delay({ view, difficulty, random, memory }) {
    if (view.finished) return null;
    const [lo, hi] = byDifficulty(difficulty, [4_500, 8_000], [2_200, 4_000], [1_000, 2_000]);
    return plannedDelay(memory, 'next', () => lo + random() * (hi - lo));
  },
  choose(ctx) {
    const { view, random, difficulty } = ctx;
    if (!planDue(ctx.memory, 'next')) return null;
    const sol = solution(ctx);
    if (!sol) return null;
    const empty = view.puzzle.map((v, i) => (v || view.entries[i] ? -1 : i)).filter((i) => i >= 0);
    if (!empty.length) return null;
    const i = pickOne(random, empty);
    // Easy occasionally slips (like a human) – never more than once.
    if (difficulty === 'easy' && view.mistakes[ctx.me] === 0 && random() < 0.03) return { index: i, value: (sol[i] % 9) + 1 };
    return { index: i, value: sol[i] };
  },
};
