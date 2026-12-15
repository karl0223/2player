import { WS_SIZE, type WordSearchMove, type WordSearchView } from '../../game-rules';
import { planDue, plannedDelay } from '../common';
import { byDifficulty } from '../difficulty';
import { pickOne } from '../random';
import type { GameAI } from '../types';

const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

/** Scans the public grid for a listed word (word positions are not in the AI's view). */
export function findWord(grid: string[][], word: string): WordSearchMove | null {
  for (let r = 0; r < WS_SIZE; r++)
    for (let c = 0; c < WS_SIZE; c++)
      for (const [dr, dc] of DIRS) {
        let k = 0;
        while (k < word.length && grid[r + dr * k]?.[c + dc * k] === word[k]) k++;
        if (k === word.length) return { start: { row: r, col: c }, end: { row: r + dr * (word.length - 1), col: c + dc * (word.length - 1) } };
      }
  return null;
}

export const wordSearchAI: GameAI<WordSearchView, WordSearchMove> = {
  delay: ({ view, difficulty, random, memory }) => {
    if (view.finished) return null;
    const [lo, hi] = byDifficulty(difficulty, [14_000, 24_000], [7_000, 13_000], [3_500, 7_000]);
    return plannedDelay(memory, 'next', () => lo + random() * (hi - lo));
  },
  choose({ view, random, memory }) {
    if (!planDue(memory, 'next')) return null;
    const left = view.words.filter((w) => w.foundBy === null);
    if (!left.length) return null;
    return findWord(view.grid, pickOne(random, left).word);
  },
};
