import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, randInt, type GameModule } from './common';

export const TOD_TARGET = 5;
export const TOD_MAX_ROUNDS = 16;

/** Family-friendly, works over chat or a video call. */
export const TRUTHS = [
  'What is the most embarrassing song you secretly love?',
  'What was your favourite cartoon as a kid?',
  'What is the weirdest food combination you enjoy?',
  'What is a skill you wish you had?',
  'What is the funniest thing that happened to you this year?',
  'Who was your first celebrity crush?',
  'What is the last thing you searched online?',
  'What is your most-used emoji?',
  'If you could swap lives with anyone for a day, who would it be?',
  'What is a fear you have that most people don’t know about?',
  'What is the best gift you ever received?',
  'What is something you’re secretly proud of?',
  'What is the worst haircut you ever had?',
  'What app do you spend way too much time on?',
  'What would you do with a million pesos tomorrow?',
  'What is a habit you’re trying to break?',
  'What is the silliest thing you have cried about?',
  'Which fictional world would you most like to live in?',
  'What is the most childish thing you still do?',
  'What is your go-to karaoke song?',
  'What is the strangest dream you remember?',
  'What is one thing on your bucket list?',
  'What is the nicest thing a stranger has done for you?',
  'What do you always forget to do?',
];
export const DARES = [
  'Do your best impression of a famous cartoon character.',
  'Send three emojis that describe your day – no words.',
  'Speak in a pirate accent until your next turn.',
  'Do 10 jumping jacks (on camera if you’re on a call).',
  'Describe your breakfast like a sports commentator.',
  'Type the alphabet backwards in chat as fast as you can.',
  'Sing the first line of any song.',
  'Show (or describe) the oldest item in the room you’re in.',
  'Make up a 4-line poem about your opponent.',
  'Talk like a robot for your next message.',
  'Balance a spoon on your nose for 10 seconds.',
  'Do your best dance move for 10 seconds.',
  'Write a compliment for your opponent using only words that start with the same letter.',
  'Tell a joke – your opponent decides if it’s funny.',
  'Name 10 animals in 20 seconds.',
  'Make your best “surprised” face and hold it for 5 seconds.',
  'Invent a new holiday and explain how people celebrate it.',
  'Describe your room as if you were a real-estate agent.',
  'Say a tongue twister three times fast: “red lorry, yellow lorry”.',
  'Draw your opponent in 30 seconds and describe it.',
  'Narrate what you’re doing right now like a nature documentary.',
  'Use only questions in your next three chat messages.',
  'Hum a song and let your opponent guess it.',
  'Give your opponent a funny new nickname and explain why.',
];

export interface TruthOrDareState extends BaseGameState {
  round: number;
  /** Who is performing this round. */
  performer: PlayerIndex;
  phase: 'choose' | 'perform';
  prompt: { kind: 'truth' | 'dare'; text: string } | null;
  usedTruths: number[];
  usedDares: number[];
  history: { performer: PlayerIndex; kind: 'truth' | 'dare'; text: string; done: boolean }[];
}

export type TruthOrDareMove = { type: 'choose'; kind: 'truth' | 'dare' } | { type: 'judge'; done: boolean };

function draw(s: TruthOrDareState, kind: 'truth' | 'dare') {
  const list = kind === 'truth' ? TRUTHS : DARES;
  const used = kind === 'truth' ? s.usedTruths : s.usedDares;
  if (used.length >= list.length) used.length = 0;
  let i = randInt(s, list.length);
  while (used.includes(i)) i = (i + 1) % list.length;
  used.push(i);
  return list[i];
}

export const truthOrDare: GameModule<TruthOrDareState, TruthOrDareState, TruthOrDareMove> = {
  type: 'truth-or-dare',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('choose'), kind: z.enum(['truth', 'dare']) }).strict(),
    z.object({ type: z.literal('judge'), done: z.boolean() }).strict(),
  ]),
  create: (_o, starter, seed) => ({ ...baseState(starter), rng: seed ?? 1, round: 1, performer: starter, phase: 'choose', prompt: null, usedTruths: [], usedDares: [], history: [] }),
  applyMove(prev, player, move) {
    if (prev.finished) return fail('The match is already over.');
    const s = clone(prev);
    if (move.type === 'choose') {
      if (s.phase !== 'choose' || player !== s.performer) return fail('It’s not your turn to choose.');
      s.prompt = { kind: move.kind, text: draw(s, move.kind) };
      s.phase = 'perform';
      s.turn = other(s.performer); // the judge acts next
      return ok(s);
    }
    if (s.phase !== 'perform' || player === s.performer) return fail('Only your opponent can judge this round.');
    s.history.push({ performer: s.performer, kind: s.prompt!.kind, text: s.prompt!.text, done: move.done });
    if (move.done) s.scores[s.performer]++;
    s.moveCount++;
    if (s.scores[s.performer] >= TOD_TARGET) return ok(finishWith(s, s.performer));
    if (s.round >= TOD_MAX_ROUNDS) return ok(finishWith(s, s.scores[0] === s.scores[1] ? null : s.scores[0] > s.scores[1] ? 0 : 1));
    s.round++;
    s.performer = other(s.performer);
    s.phase = 'choose';
    s.prompt = null;
    s.turn = s.performer;
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} challenges`,
};
