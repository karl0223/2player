import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, randInt, turnGuard, type GameModule } from './common';

export const DR_FINISH = 40;
/** Special dots: landing on a key moves you to its value. */
export const DR_BOOSTS: Record<number, number> = { 4: 10, 13: 19, 22: 28, 30: 35 };
export const DR_SLIDES: Record<number, number> = { 17: 11, 26: 20, 33: 27, 38: 31 };
export const DR_BUMP = 3;

export interface DotsRaceState extends BaseGameState {
  positions: [number, number];
  lastRoll: { player: PlayerIndex; roll: number; from: number; to: number; event: string | null } | null;
}

export type DotsRaceMove = { type: 'roll' };

export const dotsRace: GameModule<DotsRaceState, DotsRaceState, DotsRaceMove> = {
  type: 'dots-race',
  moveSchema: z.object({ type: z.literal('roll') }).strict(),
  create: (_o, starter, seed) => ({ ...baseState(starter), rng: seed ?? 1, positions: [0, 0], lastRoll: null }),
  applyMove(prev, player) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const s = clone(prev);
    const roll = randInt(s, 6) + 1;
    const from = s.positions[player];
    let to = from + roll;
    const events: string[] = [];
    if (to > DR_FINISH) {
      to = DR_FINISH - (to - DR_FINISH);
      events.push('Overshot – bounced back');
    }
    if (DR_BOOSTS[to] !== undefined) {
      events.push(`Boost! ${to} → ${DR_BOOSTS[to]}`);
      to = DR_BOOSTS[to];
    } else if (DR_SLIDES[to] !== undefined) {
      events.push(`Slide… ${to} → ${DR_SLIDES[to]}`);
      to = DR_SLIDES[to];
    }
    const opp = other(player);
    if (to === s.positions[opp] && to !== 0 && to !== DR_FINISH) {
      s.positions[opp] = Math.max(0, to - DR_BUMP);
      events.push(`Bumped rival back ${DR_BUMP}`);
    }
    s.positions[player] = to;
    s.scores = [...s.positions] as [number, number];
    s.moveCount++;
    s.lastRoll = { player, roll, from, to, event: events.join(' · ') || null };
    if (to === DR_FINISH) return ok(finishWith(s, player));
    s.turn = roll === 6 ? player : opp;
    if (roll === 6) s.lastRoll.event = [s.lastRoll.event, 'Rolled a 6 – go again'].filter(Boolean).join(' · ');
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => `Finished in ${s.moveCount} rolls`,
};
