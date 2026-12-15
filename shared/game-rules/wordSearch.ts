import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishByScore, ok, pick, randInt, shuffle, type Cell, type GameModule } from './common';

export const WS_SIZE = 10;
export const WS_WORD_COUNT = 8;
const THEMES: Record<string, string[]> = {
  Animals: ['TIGER', 'ZEBRA', 'PANDA', 'KOALA', 'OTTER', 'MOOSE', 'CAMEL', 'LLAMA', 'SHARK', 'EAGLE', 'HORSE', 'BISON', 'GECKO', 'LEMUR', 'RAVEN'],
  Food: ['PIZZA', 'PASTA', 'BREAD', 'MANGO', 'LEMON', 'HONEY', 'CANDY', 'SALAD', 'TACOS', 'BACON', 'PEACH', 'GRAPE', 'MELON', 'ADOBO', 'SUSHI'],
  Space: ['STAR', 'MOON', 'COMET', 'ORBIT', 'PLANET', 'NOVA', 'ALIEN', 'SOLAR', 'VENUS', 'COSMOS', 'ROCKET', 'METEOR', 'MARS', 'LUNAR', 'PULSAR'],
  Sports: ['GOLF', 'POLO', 'RUGBY', 'CHESS', 'SKATE', 'JUDO', 'TENNIS', 'HOCKEY', 'SOCCER', 'ROWING', 'DIVING', 'BOXING', 'KARATE', 'SURF', 'DARTS'],
  Weather: ['RAIN', 'SNOW', 'STORM', 'CLOUD', 'SUNNY', 'WINDY', 'FROST', 'HAIL', 'FOGGY', 'BREEZE', 'THUNDER', 'MIST', 'TYPHOON', 'SLEET', 'HUMID'],
};
const DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

export interface WsWord {
  word: string;
  start: Cell;
  end: Cell;
  foundBy: PlayerIndex | null;
}

export interface WordSearchState extends BaseGameState {
  theme: string;
  grid: string[][];
  words: WsWord[];
  lastFound: { player: PlayerIndex; word: string } | null;
}

export interface WordSearchView extends Omit<WordSearchState, 'words'> {
  /** Positions are only revealed for found words. */
  words: { word: string; foundBy: PlayerIndex | null; start: Cell | null; end: Cell | null }[];
}

export type WordSearchMove = { start: Cell; end: Cell };

function generate(s: WordSearchState) {
  for (;;) {
    const theme = pick(s, Object.keys(THEMES));
    const pool = shuffle(s, [...THEMES[theme]]);
    const grid: string[][] = Array.from({ length: WS_SIZE }, () => Array(WS_SIZE).fill(''));
    const words: WsWord[] = [];
    for (const word of pool) {
      if (words.length === WS_WORD_COUNT) break;
      for (let attempt = 0; attempt < 80; attempt++) {
        const [dr, dc] = DIRS[randInt(s, DIRS.length)];
        const r = randInt(s, WS_SIZE);
        const c = randInt(s, WS_SIZE);
        const er = r + dr * (word.length - 1);
        const ec = c + dc * (word.length - 1);
        if (er < 0 || ec < 0 || er >= WS_SIZE || ec >= WS_SIZE) continue;
        let fits = true;
        for (let k = 0; k < word.length; k++) {
          const ch = grid[r + dr * k][c + dc * k];
          if (ch && ch !== word[k]) fits = false;
        }
        if (!fits) continue;
        for (let k = 0; k < word.length; k++) grid[r + dr * k][c + dc * k] = word[k];
        words.push({ word, start: { row: r, col: c }, end: { row: er, col: ec }, foundBy: null });
        break;
      }
    }
    if (words.length < WS_WORD_COUNT) continue;
    const letters = 'ABCDEFGHIKLMNOPRSTUWY';
    for (const row of grid) for (let c = 0; c < WS_SIZE; c++) if (!row[c]) row[c] = letters[randInt(s, letters.length)];
    s.theme = theme;
    s.grid = grid;
    s.words = words;
    return;
  }
}

/** Letters along a straight line from start to end, or null if not a straight line. */
export function lineCells(start: Cell, end: Cell): Cell[] | null {
  const dr = Math.sign(end.row - start.row);
  const dc = Math.sign(end.col - start.col);
  const len = Math.max(Math.abs(end.row - start.row), Math.abs(end.col - start.col)) + 1;
  if (start.row + dr * (len - 1) !== end.row || start.col + dc * (len - 1) !== end.col) return null;
  return Array.from({ length: len }, (_, k) => ({ row: start.row + dr * k, col: start.col + dc * k }));
}

const cellSchema = z.object({ row: z.number().int().min(0).max(WS_SIZE - 1), col: z.number().int().min(0).max(WS_SIZE - 1) }).strict();

export const wordSearch: GameModule<WordSearchState, WordSearchView, WordSearchMove> = {
  type: 'word-search',
  moveSchema: z.object({ start: cellSchema, end: cellSchema }).strict(),
  create(_o, starter, seed) {
    const s: WordSearchState = { ...baseState(starter, null), rng: seed ?? 1, theme: '', grid: [], words: [], lastFound: null };
    generate(s);
    return s;
  },
  applyMove(prev, player, { start, end }) {
    if (prev.finished) return fail('The match is already over.');
    const cells = lineCells(start, end);
    if (!cells || cells.length < 2) return fail('Select letters in a straight line.');
    const text = cells.map((c) => prev.grid[c.row][c.col]).join('');
    const idx = prev.words.findIndex((w) => w.foundBy === null && (w.word === text || w.word === [...text].reverse().join('')));
    if (idx === -1) return fail(`“${text}” isn’t one of the hidden words.`);
    const s = clone(prev);
    s.words[idx].foundBy = player;
    s.scores[player]++;
    s.moveCount++;
    s.lastFound = { player, word: s.words[idx].word };
    if (s.words.every((w) => w.foundBy !== null)) return ok(finishByScore(s));
    return ok(s);
  },
  view(s) {
    return { ...s, words: s.words.map((w) => (w.foundBy !== null || s.finished ? w : { word: w.word, foundBy: null, start: null, end: null })) };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} words`,
};
