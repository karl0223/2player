import { backgammonLegal, type BackgammonMove, type BackgammonState, type BgStep } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

interface Pos {
  points: number[];
  bar: [number, number];
  off: [number, number];
}
const sign = (p: PlayerIndex) => (p === 0 ? 1 : -1);
const pip = (i: number, p: PlayerIndex) => (p === 0 ? i + 1 : 24 - i);

function step(pos: Pos, p: PlayerIndex, m: BgStep): Pos {
  const n: Pos = { points: [...pos.points], bar: [...pos.bar] as [number, number], off: [...pos.off] as [number, number] };
  if (m.from === 'bar') n.bar[p]--;
  else n.points[m.from] -= sign(p);
  if (m.to === 'off') n.off[p]++;
  else {
    if (n.points[m.to] * sign(p) === -1) {
      n.points[m.to] = 0;
      n.bar[p === 0 ? 1 : 0]++;
    }
    n.points[m.to] += sign(p);
  }
  return n;
}

/** Positional evaluation: race, safety (blots), made points, primes and hits. */
export function evaluateBg(pos: Pos, me: PlayerIndex): number {
  const opp: PlayerIndex = me === 0 ? 1 : 0;
  let myPips = pos.bar[me] * 25;
  let oppPips = pos.bar[opp] * 25;
  let blots = 0;
  let made = 0;
  let homeMade = 0;
  for (let i = 0; i < 24; i++) {
    const v = pos.points[i] * sign(me);
    if (v > 0) {
      myPips += v * pip(i, me);
      if (v === 1) {
        // A blot is only dangerous if opposing checkers are behind it.
        const exposed = pos.points.some((w, j) => w * sign(opp) > 0 && (me === 0 ? j < i : j > i)) || pos.bar[opp] > 0;
        if (exposed) blots += 1 + (pip(i, me) > 12 ? 0.5 : 1);
      }
      if (v >= 2) {
        made++;
        if (pip(i, me) <= 6) homeMade++;
      }
    } else if (v < 0) oppPips += -v * pip(i, opp);
  }
  return (oppPips - myPips) * 1.0 + pos.off[me] * 12 - pos.off[opp] * 12 + pos.bar[opp] * 18 - blots * 14 + made * 5 + homeMade * 6;
}

/** All complete move sequences for the remaining dice → best final position. */
function bestSequenceFirst(s: BackgammonState, me: PlayerIndex): BgStep | null {
  let best: { first: BgStep; value: number } | null = null;
  const seen = new Set<string>();
  const dfs = (pos: Pos, dice: number[], first: BgStep | null, depth: number) => {
    const legal = backgammonLegal(pos, me, dice);
    if (!legal.length || depth > 4) {
      if (first) {
        const v = evaluateBg(pos, me);
        if (!best || v > best.value) best = { first, value: v };
      }
      return;
    }
    for (const m of legal) {
      const next = step(pos, me, m);
      const key = `${depth}|${next.points.join(',')}|${next.bar}|${next.off}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const rest = [...dice];
      rest.splice(rest.indexOf(m.die), 1);
      dfs(next, rest, first ?? m, depth + 1);
    }
  };
  dfs(s, s.dice, null, 0);
  return (best as { first: BgStep } | null)?.first ?? null;
}

export const backgammonAI: GameAI<BackgammonState, BackgammonMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    if (view.phase === 'roll') return { type: 'roll' };
    const legal = backgammonLegal(view, me, view.dice);
    if (!legal.length) return null;
    let m: BgStep | null;
    if (difficulty === 'easy') m = random() < 0.6 ? pickOne(random, legal) : argmax(random, legal, (x) => evaluateBg(step(view, me, x), me));
    else if (difficulty === 'medium') m = argmax(random, legal, (x) => evaluateBg(step(view, me, x), me));
    else m = bestSequenceFirst(view, me) ?? legal[0];
    return m ? { type: 'move', from: m.from, to: m.to } : null;
  },
};
