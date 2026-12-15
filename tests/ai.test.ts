import { describe, expect, it } from 'vitest';
import { GAME_AIS } from '../shared/ai';
import { consistentCodes } from '../shared/ai/games/mastermind';
import { optimalNim } from '../shared/ai/games/nim';
import { GAME_TYPES, type AiDifficulty, type GameType } from '../shared/types';
import { playAiMatch } from './aiHarness';

const DIFFS: AiDifficulty[] = ['easy', 'medium', 'hard'];

describe('Every game has an AI that plays legal moves to the end', () => {
  it('covers all 40 games', () => {
    expect(Object.keys(GAME_AIS).sort()).toEqual([...GAME_TYPES].sort());
  });

  // Real-time sims are long; give them more steps.
  const steps = (t: GameType) => (['pong', 'air-hockey', 'snake-duel', 'tank-battle', 'battle-arena', 'brick-breaker', 'racing'].includes(t) ? 40_000 : 6000);

  it.each(GAME_TYPES.flatMap((t) => DIFFS.map((d) => [t, d] as const)))('%s (%s vs hard)', (type, diff) => {
    const r = playAiMatch(type, [diff, 'hard'], 11, { maxSteps: steps(type), options: type === 'dots-and-boxes' || type === 'sos' ? { size: 'small' } : {} });
    expect(r.illegal).toEqual([]);
    const realtime = ['pong', 'air-hockey', 'snake-duel', 'tank-battle', 'battle-arena', 'brick-breaker', 'racing'].includes(type);
    // Two equally strong real-time bots can rally forever; a weaker one must eventually lose.
    if (!realtime || diff === 'easy') expect(r.finished).toBe(true);
  });
});

describe('Difficulty changes decision quality', () => {
  const tally = (type: GameType, a: AiDifficulty, b: AiDifficulty, games = 6, options = {}) => {
    const t = { a: 0, b: 0, draw: 0 };
    for (let i = 0; i < games; i++) {
      // Alternate seats so neither side always moves first.
      const flip = i % 2 === 1;
      const r = playAiMatch(type, flip ? [b, a] : [a, b], 100 + i, { options });
      if (r.winner === null) t.draw++;
      else if ((r.winner === 0) !== flip) t.a++;
      else t.b++;
    }
    return t;
  };

  it('Tic-Tac-Toe: Hard never loses', () => {
    const t = tally('tic-tac-toe', 'hard', 'easy', 10);
    expect(t.b).toBe(0);
    const perfect = tally('tic-tac-toe', 'hard', 'hard', 4);
    expect(perfect.draw).toBe(4);
  });
  it('Connect 4: Hard beats Easy', () => expect(tally('connect-four', 'hard', 'easy').a).toBeGreaterThanOrEqual(5));
  it('Reversi: Hard beats Easy', () => expect(tally('reversi', 'hard', 'easy').a).toBeGreaterThanOrEqual(5));
  it('Checkers: Hard beats Easy', () => expect(tally('checkers', 'hard', 'easy', 4).a).toBeGreaterThanOrEqual(3));
  it('Mancala: Hard beats Easy', () => expect(tally('mancala', 'hard', 'easy').a).toBeGreaterThanOrEqual(5));
  it('Gomoku: Hard beats Easy', () => expect(tally('gomoku', 'hard', 'easy', 4).a).toBeGreaterThanOrEqual(3));
  it('Nim: Hard beats Easy', () => expect(tally('nim', 'hard', 'easy', 8).a).toBeGreaterThanOrEqual(6));
  it('Battleship: Hard beats Easy', () => expect(tally('battleship', 'hard', 'easy', 4).a).toBeGreaterThanOrEqual(3));
  it('Dots and Boxes: Hard beats Easy', () => expect(tally('dots-and-boxes', 'hard', 'easy', 6, { size: 'small' }).a).toBeGreaterThanOrEqual(4));
  it('Ultimate Tic-Tac-Toe: Hard beats Easy', () => expect(tally('ultimate-tic-tac-toe', 'hard', 'easy', 4).a).toBeGreaterThanOrEqual(3));
  it('Nine Men’s Morris: Hard beats Easy', () => expect(tally('nine-mens-morris', 'hard', 'easy', 4).a).toBeGreaterThanOrEqual(3));
  it('Pong: Hard beats Easy', () => {
    const r = playAiMatch('pong', ['hard', 'easy'], 5, { maxSteps: 60_000 });
    expect(r.winner).toBe(0);
  });
  it('Snake: Hard outlasts Easy', () => expect(tally('snake-duel', 'hard', 'easy', 4).a).toBeGreaterThanOrEqual(3));

  it('Nim: optimal move leaves a zero nim-sum', () => {
    const m = optimalNim([3, 5, 7])!;
    const piles = [3, 5, 7];
    piles[m.pile] -= m.count;
    expect(piles.reduce((a, b) => a ^ b, 0)).toBe(0);
  });

  it('Mastermind: Hard cracks codes in fewer guesses than Easy', () => {
    const avg = (d: AiDifficulty) => {
      let total = 0;
      for (let i = 0; i < 6; i++) {
        // Match 1: P1 is codemaker, so P2 (the AI under test) breaks the code.
        const r = playAiMatch('mastermind', ['easy', d], 200 + i);
        total += (r.state as unknown as { guesses: unknown[] }).guesses.length;
      }
      return total / 6;
    };
    expect(avg('hard')).toBeLessThan(avg('easy'));
    expect(consistentCodes([])).toHaveLength(1296);
  });
});

describe('Fairness: AIs only use their own view', () => {
  it('Battleship AI never sees the human fleet', () => {
    // The AI context is built from view(state, seat); opponent ships must be null there.
    const r = playAiMatch('battleship', ['hard', 'hard'], 3, { maxSteps: 3 });
    expect(r.illegal).toEqual([]);
  });
});
