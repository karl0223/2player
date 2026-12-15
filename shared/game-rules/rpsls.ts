import { z } from 'zod';
import type { BaseGameState, GameOptions, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, type GameModule } from './common';

export const RPSLS_CHOICES = ['rock', 'paper', 'scissors', 'lizard', 'spock'] as const;
export type RpslsChoice = (typeof RPSLS_CHOICES)[number];

/** What each choice defeats, and the verb used. */
export const RPSLS_BEATS: Record<RpslsChoice, Partial<Record<RpslsChoice, string>>> = {
  rock: { scissors: 'crushes', lizard: 'crushes' },
  paper: { rock: 'covers', spock: 'disproves' },
  scissors: { paper: 'cuts', lizard: 'decapitates' },
  lizard: { spock: 'poisons', paper: 'eats' },
  spock: { scissors: 'smashes', rock: 'vaporizes' },
};

export function rpslsWinner(a: RpslsChoice, b: RpslsChoice): PlayerIndex | null {
  if (a === b) return null;
  return RPSLS_BEATS[a][b] ? 0 : 1;
}

export interface RpslsRound {
  choices: [RpslsChoice, RpslsChoice];
  winner: PlayerIndex | null;
}

export interface RpslsState extends BaseGameState {
  bestOf: 3 | 5 | 10;
  target: number;
  pending: [RpslsChoice | null, RpslsChoice | null];
  rounds: RpslsRound[];
}

export interface RpslsView extends Omit<RpslsState, 'pending'> {
  chosen: [boolean, boolean];
  myChoice: RpslsChoice | null;
}

export type RpslsMove = { choice: RpslsChoice };

export const rpsls: GameModule<RpslsState, RpslsView, RpslsMove> = {
  type: 'rpsls',
  moveSchema: z.object({ choice: z.enum(RPSLS_CHOICES) }).strict(),
  create(options: GameOptions, starter) {
    const bestOf = options.bestOf ?? 3;
    return { ...baseState(starter, null), bestOf, target: Math.floor(bestOf / 2) + 1, pending: [null, null], rounds: [] };
  },
  applyMove(prev, player, { choice }) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.pending[player] !== null) return fail('You already locked in your choice for this round.');
    const s = clone(prev);
    s.pending[player] = choice;
    s.moveCount++;
    const [a, b] = s.pending;
    if (a && b) {
      const winner = rpslsWinner(a, b);
      s.rounds.push({ choices: [a, b], winner });
      if (winner !== null) s.scores[winner]++;
      s.pending = [null, null];
      if (winner !== null && s.scores[winner] >= s.target) return ok(finishWith(s, winner));
    }
    return ok(s);
  },
  view(state, viewer) {
    const { pending, ...rest } = state;
    return { ...rest, chosen: [pending[0] !== null, pending[1] !== null], myChoice: viewer === null ? null : pending[viewer] };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} (best of ${s.bestOf})`,
};
