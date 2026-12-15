import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, shuffle, type GameModule } from './common';

export const SUDOKU_MAX_MISTAKES = 3;
const TARGET_GIVENS = 34;

/** Counts solutions (stops at `limit`). grid: 81 numbers, 0 = empty. */
function countSolutions(grid: number[], limit = 2): number {
  let best = -1;
  let bestOpts: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (grid[i]) continue;
    const opts = candidates(grid, i);
    if (opts.length === 0) return 0;
    if (best === -1 || opts.length < bestOpts.length) {
      best = i;
      bestOpts = opts;
      if (opts.length === 1) break;
    }
  }
  if (best === -1) return 1;
  let count = 0;
  for (const v of bestOpts) {
    grid[best] = v;
    count += countSolutions(grid, limit - count);
    grid[best] = 0;
    if (count >= limit) break;
  }
  return count;
}

function candidates(grid: number[], i: number): number[] {
  const r = Math.floor(i / 9);
  const c = i % 9;
  const used = new Set<number>();
  for (let k = 0; k < 9; k++) {
    used.add(grid[r * 9 + k]);
    used.add(grid[k * 9 + c]);
  }
  const br = r - (r % 3);
  const bc = c - (c % 3);
  for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) used.add(grid[(br + dr) * 9 + bc + dc]);
  const out: number[] = [];
  for (let v = 1; v <= 9; v++) if (!used.has(v)) out.push(v);
  return out;
}

/** Generate a puzzle with a unique solution using the seeded PRNG. */
export function generateSudoku(holder: { rng?: number }): { puzzle: number[]; solution: number[] } {
  const grid = Array(81).fill(0);
  const fill = (i: number): boolean => {
    if (i === 81) return true;
    for (const v of shuffle(holder, candidates(grid, i))) {
      grid[i] = v;
      if (fill(i + 1)) return true;
    }
    grid[i] = 0;
    return false;
  };
  fill(0);
  const solution = [...grid];
  const puzzle = [...grid];
  let givens = 81;
  for (const i of shuffle(holder, Array.from({ length: 81 }, (_, k) => k))) {
    if (givens <= TARGET_GIVENS) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions([...puzzle]) !== 1) puzzle[i] = keep;
    else givens--;
  }
  return { puzzle, solution };
}

export interface SudokuState extends BaseGameState {
  puzzle: number[];
  /** Secret. */
  solution: number[];
  /** Each player's correct entries (0 = empty). Private to each player. */
  entries: [number[], number[]];
  mistakes: [number, number];
  lastMistake: { player: PlayerIndex; index: number; value: number } | null;
}

export interface SudokuView extends Omit<SudokuState, 'solution' | 'entries'> {
  /** Your own entries. */
  entries: number[];
  /** Cells filled by each player (progress). */
  progress: [number, number];
  toFill: number;
  /** Full solution once the match is over. */
  solution: number[] | null;
}

export type SudokuMove = { index: number; value: number };

export const sudokuRace: GameModule<SudokuState, SudokuView, SudokuMove> = {
  type: 'sudoku-race',
  moveSchema: z.object({ index: z.number().int().min(0).max(80), value: z.number().int().min(1).max(9) }).strict(),
  create(_o, starter, seed) {
    const s: SudokuState = { ...baseState(starter, null), rng: seed ?? 1, puzzle: [], solution: [], entries: [Array(81).fill(0), Array(81).fill(0)], mistakes: [0, 0], lastMistake: null };
    const { puzzle, solution } = generateSudoku(s);
    s.puzzle = puzzle;
    s.solution = solution;
    return s;
  },
  applyMove(prev, player, { index, value }) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.puzzle[index]) return fail('That cell is part of the puzzle.');
    if (prev.entries[player][index]) return fail('You already solved that cell.');
    const s = clone(prev);
    s.moveCount++;
    if (s.solution[index] !== value) {
      s.mistakes[player]++;
      s.lastMistake = { player, index, value };
      if (s.mistakes[player] >= SUDOKU_MAX_MISTAKES) return ok(finishWith(s, other(player)));
      return ok(s);
    }
    s.entries[player][index] = value;
    s.lastMistake = null;
    const filled = s.entries[player].filter(Boolean).length;
    s.scores[player] = filled;
    if (filled === s.puzzle.filter((v) => !v).length) return ok(finishWith(s, player));
    return ok(s);
  },
  view(s, viewer) {
    const toFill = s.puzzle.filter((v) => !v).length;
    const { solution, entries, ...rest } = s;
    return {
      ...rest,
      entries: viewer === null ? Array(81).fill(0) : entries[viewer],
      progress: [entries[0].filter(Boolean).length, entries[1].filter(Boolean).length],
      toFill,
      solution: s.finished ? solution : null,
      // Don't reveal the opponent's wrong guess position/value.
      lastMistake: s.lastMistake && s.lastMistake.player === viewer ? s.lastMistake : null,
    };
  },
  summary: (s) => (s.mistakes[s.winner === 0 ? 1 : 0] >= SUDOKU_MAX_MISTAKES ? 'Opponent made 3 mistakes' : 'Solved first'),
};
