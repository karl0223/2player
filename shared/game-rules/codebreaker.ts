import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, type GameModule } from './common';

export const CB_LENGTH = 4;
export const CB_MAX_GUESSES = 12;

export interface CodebreakerGuess {
  code: string;
  bulls: number;
  cows: number;
}

export interface CodebreakerState extends BaseGameState {
  phase: 'setting' | 'guessing';
  secrets: [string | null, string | null];
  guesses: [CodebreakerGuess[], CodebreakerGuess[]];
  /** Set when the starter cracks the code: the other player gets one last turn to equalise. */
  crackedBy: PlayerIndex | null;
}

export interface CodebreakerView extends Omit<CodebreakerState, 'secrets'> {
  secrets: [string | null, string | null];
  ready: [boolean, boolean];
}

export type CodebreakerMove = { type: 'secret'; code: string } | { type: 'guess'; code: string };

export function bullsAndCows(secret: string, guess: string) {
  let bulls = 0;
  let cows = 0;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === secret[i]) bulls++;
    else if (secret.includes(guess[i])) cows++;
  }
  return { bulls, cows };
}

const codeSchema = z.string().regex(/^\d{4}$/).refine((c) => new Set(c).size === CB_LENGTH, 'Use 4 different digits.');

export const codebreaker: GameModule<CodebreakerState, CodebreakerView, CodebreakerMove> = {
  type: 'codebreaker',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('secret'), code: codeSchema }).strict(),
    z.object({ type: z.literal('guess'), code: codeSchema }).strict(),
  ]),
  create: (_o, starter) => ({ ...baseState(starter, null), phase: 'setting', secrets: [null, null], guesses: [[], []], crackedBy: null }),
  applyMove(prev, player, move) {
    if (prev.finished) return fail('The match is already over.');
    const s = clone(prev);
    const opp = other(player);
    if (move.type === 'secret') {
      if (s.phase !== 'setting') return fail('Codes are already set.');
      if (s.secrets[player]) return fail('Your code is already locked in.');
      s.secrets[player] = move.code;
      if (s.secrets[0] && s.secrets[1]) {
        s.phase = 'guessing';
        s.turn = s.starter;
      }
      return ok(s);
    }
    if (s.phase !== 'guessing') return fail('Wait until both codes are set.');
    if (s.turn !== player) return fail('It is not your turn.');
    const res = bullsAndCows(s.secrets[opp]!, move.code);
    s.guesses[player].push({ code: move.code, ...res });
    s.moveCount++;
    s.scores[player] = s.guesses[player].length;
    const cracked = res.bulls === CB_LENGTH;
    if (s.crackedBy !== null) {
      // Equalising turn for the second player.
      return ok(finishWith(s, cracked ? null : s.crackedBy));
    }
    if (cracked) {
      if (player === s.starter) {
        s.crackedBy = player;
        s.turn = opp;
        return ok(s);
      }
      return ok(finishWith(s, player));
    }
    if (s.guesses[0].length >= CB_MAX_GUESSES && s.guesses[1].length >= CB_MAX_GUESSES) return ok(finishWith(s, null));
    s.turn = opp;
    return ok(s);
  },
  view(s, viewer) {
    return {
      ...s,
      secrets: [s.finished || viewer === 0 ? s.secrets[0] : null, s.finished || viewer === 1 ? s.secrets[1] : null],
      ready: [s.secrets[0] !== null, s.secrets[1] !== null],
    };
  },
  summary: (s) => (s.draw ? 'Both cracked it – draw' : `Cracked in ${s.guesses[s.winner!].length} guesses`),
};
