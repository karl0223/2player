import { z } from 'zod';
import type { BaseGameState, GameOptions, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, type GameModule } from './common';

export const RPS_CHOICES = ['rock', 'paper', 'scissors'] as const;
export type RpsChoice = (typeof RPS_CHOICES)[number];
export const RPS_BEST_OF = [3, 5, 10] as const;

const BEATS: Record<RpsChoice, RpsChoice> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export interface RpsRound {
  choices: [RpsChoice, RpsChoice];
  winner: PlayerIndex | null;
}

export interface RpsState extends BaseGameState {
  bestOf: 3 | 5 | 10;
  /** Wins needed to take the match. */
  target: number;
  /** Secret, unrevealed picks for the current round. Never sent to the opponent. */
  pending: [RpsChoice | null, RpsChoice | null];
  rounds: RpsRound[];
}

export interface RpsView extends Omit<RpsState, 'pending'> {
  /** Whether each player has locked in a pick this round. */
  chosen: [boolean, boolean];
  /** The viewer's own pick for the current round, if any. */
  myChoice: RpsChoice | null;
}

export type RpsMove = { choice: RpsChoice };

export function rpsWinner(a: RpsChoice, b: RpsChoice): PlayerIndex | null {
  if (a === b) return null;
  return BEATS[a] === b ? 0 : 1;
}

export const rockPaperScissors: GameModule<RpsState, RpsView, RpsMove> = {
  type: 'rock-paper-scissors',
  moveSchema: z.object({ choice: z.enum(RPS_CHOICES) }).strict(),
  create(options: GameOptions, starter) {
    const bestOf = options.bestOf ?? 3;
    return { ...baseState(starter, null), bestOf, target: Math.floor(bestOf / 2) + 1, pending: [null, null], rounds: [] };
  },
  applyMove(prev, player, { choice }) {
    if (prev.finished) return fail('The match is already over.');
    if (prev.pending[player] !== null) return fail('You already locked in your choice for this round.');
    const state = clone(prev);
    state.pending[player] = choice;
    state.moveCount++;
    const [a, b] = state.pending;
    if (a && b) {
      const winner = rpsWinner(a, b);
      state.rounds.push({ choices: [a, b], winner });
      if (winner !== null) state.scores[winner]++;
      state.pending = [null, null];
      if (winner !== null && state.scores[winner] >= state.target) return ok(finishWith(state, winner));
    }
    return ok(state);
  },
  view(state, viewer) {
    const { pending, ...rest } = state;
    return {
      ...rest,
      chosen: [pending[0] !== null, pending[1] !== null],
      myChoice: viewer === null ? null : pending[viewer],
    };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} (best of ${s.bestOf})`,
};
