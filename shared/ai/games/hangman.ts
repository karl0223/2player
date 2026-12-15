import { HANGMAN_WORDS, type HangmanMove, type HangmanView } from '../../game-rules';
import { myTurnDelay } from '../common';
import { pickOne } from '../random';
import type { GameAI } from '../types';

/** English letter frequency (most to least common). */
const FREQ = 'ETAOINSRHLDCUMFPGWYBVKXJQZ';

/** Words from the public word list that fit everything revealed so far. */
export function hangmanCandidates(view: HangmanView): string[] {
  const missed = view.guessed.filter((l) => !view.pattern.includes(l));
  return HANGMAN_WORDS.filter(([w, cat]) => {
    if (cat !== view.category || w.length !== view.pattern.length) return false;
    return [...w].every((ch, i) => (view.pattern[i] ? view.pattern[i] === ch : !view.guessed.includes(ch))) && !missed.some((m) => w.includes(m));
  }).map(([w]) => w);
}

export const hangmanAI: GameAI<HangmanView, HangmanMove> = {
  delay: myTurnDelay,
  choose({ view, difficulty, random }) {
    const open = FREQ.split('').filter((l) => !view.guessed.includes(l));
    if (!open.length) return null;
    if (difficulty === 'easy') {
      // Leans on common letters but often guesses badly.
      return { type: 'letter', letter: random() < 0.5 ? open[0] : pickOne(random, open) };
    }
    if (difficulty === 'medium') return { type: 'letter', letter: random() < 0.8 ? open[0] : open[Math.min(open.length - 1, 1 + Math.floor(random() * 3))] };
    // Hard: narrow down with the word list and pick the letter that appears in the most candidates.
    const cands = hangmanCandidates(view);
    if (cands.length === 1) return { type: 'solve', word: cands[0] };
    if (cands.length) {
      const counts = new Map<string, number>();
      for (const w of cands) for (const ch of new Set(w)) if (!view.guessed.includes(ch)) counts.set(ch, (counts.get(ch) ?? 0) + 1);
      const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      if (best) return { type: 'letter', letter: best[0] };
    }
    return { type: 'letter', letter: open[0] };
  },
};
