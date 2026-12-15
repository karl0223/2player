import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishByScore, ok, other, pick, turnGuard, type GameModule } from './common';

export const HANGMAN_WORDS: [string, string][] = [
  ['ELEPHANT', 'Animal'], ['GIRAFFE', 'Animal'], ['PENGUIN', 'Animal'], ['DOLPHIN', 'Animal'], ['KANGAROO', 'Animal'], ['OCTOPUS', 'Animal'], ['CHEETAH', 'Animal'], ['TORTOISE', 'Animal'], ['FLAMINGO', 'Animal'], ['HEDGEHOG', 'Animal'],
  ['PINEAPPLE', 'Food'], ['AVOCADO', 'Food'], ['NOODLES', 'Food'], ['PANCAKE', 'Food'], ['BROCCOLI', 'Food'], ['MANGO', 'Food'], ['SANDWICH', 'Food'], ['CHOCOLATE', 'Food'], ['DUMPLING', 'Food'], ['POPCORN', 'Food'],
  ['VOLCANO', 'Nature'], ['RAINBOW', 'Nature'], ['WATERFALL', 'Nature'], ['GLACIER', 'Nature'], ['THUNDER', 'Nature'], ['CANYON', 'Nature'], ['ISLAND', 'Nature'], ['FOREST', 'Nature'], ['DESERT', 'Nature'], ['LAGOON', 'Nature'],
  ['GUITAR', 'Music'], ['TRUMPET', 'Music'], ['VIOLIN', 'Music'], ['DRUMS', 'Music'], ['HARMONICA', 'Music'], ['PIANO', 'Music'], ['UKULELE', 'Music'], ['MELODY', 'Music'], ['RHYTHM', 'Music'], ['CHORUS', 'Music'],
  ['ROCKET', 'Space'], ['GALAXY', 'Space'], ['ASTEROID', 'Space'], ['COMET', 'Space'], ['ORBIT', 'Space'], ['SATURN', 'Space'], ['ECLIPSE', 'Space'], ['TELESCOPE', 'Space'], ['NEBULA', 'Space'], ['METEOR', 'Space'],
  ['BICYCLE', 'Transport'], ['SUBMARINE', 'Transport'], ['HELICOPTER', 'Transport'], ['SCOOTER', 'Transport'], ['TRACTOR', 'Transport'], ['SAILBOAT', 'Transport'], ['AIRPLANE', 'Transport'], ['JEEPNEY', 'Transport'], ['TRAIN', 'Transport'], ['CANOE', 'Transport'],
  ['BASKETBALL', 'Sport'], ['VOLLEYBALL', 'Sport'], ['SWIMMING', 'Sport'], ['KARATE', 'Sport'], ['TENNIS', 'Sport'], ['ARCHERY', 'Sport'], ['BOXING', 'Sport'], ['CYCLING', 'Sport'], ['BADMINTON', 'Sport'], ['SURFING', 'Sport'],
  ['LIBRARY', 'Place'], ['MUSEUM', 'Place'], ['HOSPITAL', 'Place'], ['STADIUM', 'Place'], ['BAKERY', 'Place'], ['AIRPORT', 'Place'], ['CASTLE', 'Place'], ['MARKET', 'Place'], ['THEATER', 'Place'], ['LIGHTHOUSE', 'Place'],
];
export const HANGMAN_ROUNDS = 3;
export const HANGMAN_MAX_MISSES = 6;
const COMPLETE_BONUS = 3;

export interface HangmanState extends BaseGameState {
  round: number;
  /** Secret – hidden from both players until revealed. */
  word: string;
  category: string;
  guessed: string[];
  misses: number;
  lastEvent: { player: PlayerIndex; text: string } | null;
  previous: { word: string; solvedBy: PlayerIndex | null }[];
  used: string[];
}

export interface HangmanView extends Omit<HangmanState, 'word' | 'used'> {
  /** Letters revealed so far (null = hidden). Full word once the match ends. */
  pattern: (string | null)[];
}

export type HangmanMove = { type: 'letter'; letter: string } | { type: 'solve'; word: string };

function newWord(s: HangmanState) {
  const pool = HANGMAN_WORDS.filter(([w]) => !s.used.includes(w));
  const [word, category] = pick(s, pool.length ? pool : HANGMAN_WORDS);
  s.word = word;
  s.category = category;
  s.used.push(word);
  s.guessed = [];
  s.misses = 0;
}

const solved = (s: HangmanState) => [...s.word].every((ch) => s.guessed.includes(ch));

function endRound(s: HangmanState, solvedBy: PlayerIndex | null) {
  s.previous.push({ word: s.word, solvedBy });
  if (s.round >= HANGMAN_ROUNDS) return finishByScore(s);
  s.round++;
  newWord(s);
  // Alternate who starts each word.
  s.turn = ((s.starter + s.round - 1) % 2) as PlayerIndex;
  return s;
}

export const hangman: GameModule<HangmanState, HangmanView, HangmanMove> = {
  type: 'hangman',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('letter'), letter: z.string().regex(/^[A-Za-z]$/) }).strict(),
    z.object({ type: z.literal('solve'), word: z.string().min(1).max(20).regex(/^[A-Za-z ]+$/) }).strict(),
  ]),
  create(_o, starter, seed) {
    const s: HangmanState = { ...baseState(starter), rng: seed ?? 1, round: 1, word: '', category: '', guessed: [], misses: 0, lastEvent: null, previous: [], used: [] };
    newWord(s);
    return s;
  },
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const s = clone(prev);
    const opp = other(player);
    s.moveCount++;
    if (move.type === 'letter') {
      const L = move.letter.toUpperCase();
      if (s.guessed.includes(L)) return fail(`${L} was already guessed.`);
      s.guessed.push(L);
      const hits = [...s.word].filter((ch) => ch === L).length;
      if (hits) {
        s.scores[player] += hits;
        s.lastEvent = { player, text: `${L} is in the word ×${hits}` };
        if (solved(s)) {
          s.scores[player] += COMPLETE_BONUS;
          s.lastEvent = { player, text: `Completed “${s.word}”! +${COMPLETE_BONUS} bonus` };
          return ok(endRound(s, player));
        }
        return ok(s); // keep the turn
      }
      s.misses++;
      s.lastEvent = { player, text: `No ${L}` };
    } else {
      const guess = move.word.toUpperCase().replace(/\s+/g, '');
      if (guess === s.word) {
        const hidden = [...s.word].filter((ch) => !s.guessed.includes(ch)).length;
        s.scores[player] += hidden + COMPLETE_BONUS;
        s.lastEvent = { player, text: `Solved “${s.word}”! +${hidden + COMPLETE_BONUS}` };
        s.guessed = [...new Set([...s.guessed, ...s.word])];
        return ok(endRound(s, player));
      }
      s.misses += 2;
      s.lastEvent = { player, text: `“${guess}” is wrong (−2 lives)` };
    }
    if (s.misses >= HANGMAN_MAX_MISSES) {
      s.lastEvent = { player, text: `Out of lives – the word was “${s.word}”` };
      return ok(endRound(s, null));
    }
    s.turn = opp;
    return ok(s);
  },
  view(s) {
    const { word, used: _used, ...rest } = s;
    return { ...rest, pattern: [...word].map((ch) => (s.finished || s.guessed.includes(ch) ? ch : null)) };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} points`,
};
