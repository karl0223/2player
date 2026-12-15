import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, randInt, turnGuard, type GameModule } from './common';

export type Hair = 'black' | 'brown' | 'blonde' | 'red' | 'gray' | 'bald';
export type Eyes = 'brown' | 'blue' | 'green';

export interface Character {
  id: number;
  name: string;
  hair: Hair;
  eyes: Eyes;
  glasses: boolean;
  hat: boolean;
  beard: boolean;
  earrings: boolean;
  smiling: boolean;
  /** Visual only. */
  skin: number;
}

const C = (id: number, name: string, hair: Hair, eyes: Eyes, flags: string, skin: number): Character => ({
  id, name, hair, eyes, skin,
  glasses: flags.includes('g'), hat: flags.includes('h'), beard: flags.includes('b'), earrings: flags.includes('e'), smiling: flags.includes('s'),
});

export const CHARACTERS: Character[] = [
  C(0, 'Ana', 'black', 'brown', 'es', 2), C(1, 'Ben', 'brown', 'blue', 'b', 0), C(2, 'Cora', 'red', 'green', 'gs', 0),
  C(3, 'Dev', 'black', 'brown', 'hb', 3), C(4, 'Elle', 'blonde', 'blue', 'e', 0), C(5, 'Finn', 'red', 'blue', 'hs', 0),
  C(6, 'Gus', 'gray', 'brown', 'gb', 1), C(7, 'Hana', 'black', 'brown', 'gh', 1), C(8, 'Ivan', 'bald', 'green', 'bs', 1),
  C(9, 'Jade', 'brown', 'green', 'es', 2), C(10, 'Kai', 'blonde', 'brown', 'gs', 2), C(11, 'Lia', 'gray', 'blue', 'ge', 0),
  C(12, 'Milo', 'brown', 'brown', 'h', 3), C(13, 'Nia', 'black', 'green', 'hes', 3), C(14, 'Omar', 'bald', 'brown', 'g', 3),
  C(15, 'Pia', 'blonde', 'green', 'hs', 0), C(16, 'Quin', 'red', 'brown', 'b', 1), C(17, 'Rosa', 'brown', 'blue', 'ge', 1),
  C(18, 'Sam', 'blonde', 'blue', 'b', 1), C(19, 'Tara', 'red', 'brown', 'e', 2), C(20, 'Udo', 'gray', 'green', 'hbs', 0),
  C(21, 'Vera', 'black', 'blue', 's', 2), C(22, 'Wes', 'bald', 'blue', 'hs', 2), C(23, 'Yuki', 'brown', 'green', 'g', 1),
];

export interface Question {
  id: string;
  text: string;
  test: (c: Character) => boolean;
}

export const QUESTIONS: Question[] = [
  ...(['black', 'brown', 'blonde', 'red', 'gray'] as Hair[]).map((h) => ({ id: `hair-${h}`, text: `Does your person have ${h} hair?`, test: (c: Character) => c.hair === h })),
  { id: 'bald', text: 'Is your person bald?', test: (c) => c.hair === 'bald' },
  ...(['brown', 'blue', 'green'] as Eyes[]).map((e) => ({ id: `eyes-${e}`, text: `Does your person have ${e} eyes?`, test: (c: Character) => c.eyes === e })),
  { id: 'glasses', text: 'Does your person wear glasses?', test: (c) => c.glasses },
  { id: 'hat', text: 'Is your person wearing a hat?', test: (c) => c.hat },
  { id: 'beard', text: 'Does your person have a beard?', test: (c) => c.beard },
  { id: 'earrings', text: 'Does your person wear earrings?', test: (c) => c.earrings },
  { id: 'smiling', text: 'Is your person smiling?', test: (c) => c.smiling },
];

export interface WhoIsItState extends BaseGameState {
  secrets: [number, number];
  /** Characters each player has ruled out. */
  eliminated: [number[], number[]];
  log: { player: PlayerIndex; question: string; answer: boolean }[];
  lastGuess: { player: PlayerIndex; character: number; correct: boolean } | null;
}

export interface WhoIsItView extends Omit<WhoIsItState, 'secrets'> {
  /** Your own secret character; the opponent's only once the match is over. */
  secrets: [number | null, number | null];
}

export type WhoIsItMove = { type: 'ask'; question: string } | { type: 'guess'; character: number };

export const whoIsIt: GameModule<WhoIsItState, WhoIsItView, WhoIsItMove> = {
  type: 'who-is-it',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('ask'), question: z.string().max(20) }).strict(),
    z.object({ type: z.literal('guess'), character: z.number().int().min(0).max(CHARACTERS.length - 1) }).strict(),
  ]),
  create(_o, starter, seed) {
    const s: WhoIsItState = { ...baseState(starter), rng: seed ?? 1, secrets: [0, 0], eliminated: [[], []], log: [], lastGuess: null };
    const a = randInt(s, CHARACTERS.length);
    let b = randInt(s, CHARACTERS.length - 1);
    if (b >= a) b++;
    s.secrets = [a, b];
    return s;
  },
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const s = clone(prev);
    const opp = other(player);
    const target = CHARACTERS[s.secrets[opp]];
    s.moveCount++;
    if (move.type === 'ask') {
      const q = QUESTIONS.find((x) => x.id === move.question);
      if (!q) return fail('Unknown question.');
      if (s.log.some((l) => l.player === player && l.question === q.id)) return fail('You already asked that.');
      const answer = q.test(target);
      s.log.push({ player, question: q.id, answer });
      // Flip down everyone who doesn't match the (truthful) answer.
      for (const c of CHARACTERS) if (q.test(c) !== answer && !s.eliminated[player].includes(c.id)) s.eliminated[player].push(c.id);
      s.turn = opp;
      return ok(s);
    }
    const correct = move.character === target.id;
    s.lastGuess = { player, character: move.character, correct };
    s.scores[correct ? player : opp] = 1;
    return ok(finishWith(s, correct ? player : opp));
  },
  view(s, viewer) {
    const secrets: [number | null, number | null] = [
      s.finished || viewer === 0 ? s.secrets[0] : null,
      s.finished || viewer === 1 ? s.secrets[1] : null,
    ];
    return { ...s, secrets };
  },
  summary: (s) => (s.lastGuess?.correct ? `Guessed ${CHARACTERS[s.lastGuess.character].name} after ${s.log.length} questions` : 'Wrong guess'),
};
