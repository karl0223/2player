import { RPS_CHOICES, RPSLS_BEATS, RPSLS_CHOICES, type RpsChoice, type RpslsChoice, type RpslsMove, type RpslsView, type RpsMove, type RpsView } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { byDifficulty } from '../difficulty';
import { pickOne } from '../random';
import type { GameAI } from '../types';

/**
 * Adaptive hand-game AI. It only uses rounds that have already been revealed
 * (the opponent's pending pick is not in its view), so it never peeks.
 */
function adaptive<C extends string>(choices: readonly C[], beats: (a: C, b: C) => boolean) {
  const counters = (c: C) => choices.filter((x) => beats(x, c));
  return (history: [C, C][], me: PlayerIndex, difficulty: 'easy' | 'medium' | 'hard', random: () => number): C => {
    const opp = (me === 0 ? 1 : 0) as PlayerIndex;
    const theirs = history.map((h) => h[opp]);
    if (difficulty === 'easy' || theirs.length < 2 || random() < byDifficulty(difficulty, 1, 0.35, 0.15)) return pickOne(random, choices);
    const scores = new Map<C, number>(choices.map((c) => [c, 0]));
    // Frequency of their choices (recent rounds weigh more).
    theirs.forEach((c, i) => scores.set(c, scores.get(c)! + 1 + i / theirs.length));
    if (difficulty === 'hard') {
      // Markov: what they played after their last choice.
      const last = theirs[theirs.length - 1];
      for (let i = 0; i < theirs.length - 1; i++) if (theirs[i] === last) scores.set(theirs[i + 1], scores.get(theirs[i + 1])! + 2.5);
    }
    const predicted = [...scores.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return pickOne(random, counters(predicted));
  };
}

const rpsBeats = (a: RpsChoice, b: RpsChoice) => ({ rock: 'scissors', paper: 'rock', scissors: 'paper' })[a] === b;
const rpsPick = adaptive(RPS_CHOICES, rpsBeats);
const rpslsPick = adaptive(RPSLS_CHOICES, (a: RpslsChoice, b: RpslsChoice) => !!RPSLS_BEATS[a][b]);

const handDelay = (view: { finished: boolean; chosen: [boolean, boolean] }, me: PlayerIndex, random: () => number) =>
  view.finished || view.chosen[me] ? null : 700 + random() * 900;

export const rpsAI: GameAI<RpsView, RpsMove> = {
  delay: ({ view, me, random }) => handDelay(view, me, random),
  choose: ({ view, me, difficulty, random }) => (view.chosen[me] ? null : { choice: rpsPick(view.rounds.map((r) => r.choices), me, difficulty, random) }),
};

export const rpslsAI: GameAI<RpslsView, RpslsMove> = {
  delay: ({ view, me, random }) => handDelay(view, me, random),
  choose: ({ view, me, difficulty, random }) => (view.chosen[me] ? null : { choice: rpslsPick(view.rounds.map((r) => r.choices), me, difficulty, random) }),
};
