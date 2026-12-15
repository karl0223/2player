import { CHARACTERS, QUESTIONS, type WhoIsItMove, type WhoIsItView } from '../../game-rules';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

/** Uses only its own board (the characters it has ruled out) and the questions' public answers. */
export const whoIsItAI: GameAI<WhoIsItView, WhoIsItMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    const out = new Set(view.eliminated[me]);
    const remaining = CHARACTERS.filter((c) => !out.has(c.id));
    const asked = new Set(view.log.filter((l) => l.player === me).map((l) => l.question));
    const guessAt = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 2 : 1;
    if (remaining.length <= guessAt) return { type: 'guess', character: pickOne(random, remaining).id };
    const useful = QUESTIONS.filter((q) => !asked.has(q.id)).filter((q) => {
      const yes = remaining.filter(q.test).length;
      return yes > 0 && yes < remaining.length;
    });
    if (!useful.length) return { type: 'guess', character: pickOne(random, remaining).id };
    if (difficulty === 'easy') return { type: 'ask', question: pickOne(random, useful).id };
    // Medium/Hard: the question that splits the remaining faces most evenly (Hard picks the exact best).
    const q = argmax(random, useful, (x) => -Math.abs(remaining.filter(x.test).length - remaining.length / 2) + (difficulty === 'medium' ? random() * 3 : 0));
    return { type: 'ask', question: q!.id };
  },
};
