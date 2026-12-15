import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, randInt, turnGuard, type GameModule } from './common';

/**
 * Board: points[0..23] signed counts (positive = Player 1, negative = Player 2).
 * Player 1 moves 23 → 0 and bears off below 0 (home = 0..5).
 * Player 2 moves 0 → 23 and bears off above 23 (home = 18..23).
 */
export type BgFrom = number | 'bar';
export type BgTo = number | 'off';

export interface BgStep {
  from: BgFrom;
  to: BgTo;
  die: number;
}

export interface BackgammonState extends BaseGameState {
  points: number[];
  bar: [number, number];
  off: [number, number];
  phase: 'roll' | 'move';
  /** Dice still to be used this turn. */
  dice: number[];
  /** The full roll (for display). */
  rolled: number[];
  lastMoves: BgStep[];
  message: string | null;
}

export type BackgammonMove = { type: 'roll' } | { type: 'move'; from: BgFrom; to: BgTo };

interface Pos {
  points: number[];
  bar: [number, number];
  off: [number, number];
}

const sign = (p: PlayerIndex) => (p === 0 ? 1 : -1);
const own = (pos: Pos, i: number, p: PlayerIndex) => pos.points[i] * sign(p) > 0;
const blocked = (pos: Pos, i: number, p: PlayerIndex) => pos.points[i] * sign(p) <= -2;
/** Distance from point i to bearing off. */
const pipOf = (i: number, p: PlayerIndex) => (p === 0 ? i + 1 : 24 - i);

function allHome(pos: Pos, p: PlayerIndex) {
  if (pos.bar[p] > 0) return false;
  for (let i = 0; i < 24; i++) if (own(pos, i, p) && pipOf(i, p) > 6) return false;
  return true;
}

/** Single moves for one die value. */
function movesForDie(pos: Pos, p: PlayerIndex, d: number): BgStep[] {
  const res: BgStep[] = [];
  if (pos.bar[p] > 0) {
    const entry = p === 0 ? 24 - d : d - 1;
    if (!blocked(pos, entry, p)) res.push({ from: 'bar', to: entry, die: d });
    return res;
  }
  const home = allHome(pos, p);
  for (let i = 0; i < 24; i++) {
    if (!own(pos, i, p)) continue;
    const t = p === 0 ? i - d : i + d;
    if (t >= 0 && t <= 23) {
      if (!blocked(pos, t, p)) res.push({ from: i, to: t, die: d });
    } else if (home) {
      const pip = pipOf(i, p);
      if (pip === d) res.push({ from: i, to: 'off', die: d });
      else if (pip < d) {
        // Bearing off with a larger die is only allowed from the farthest occupied point.
        let farther = false;
        for (let j = 0; j < 24; j++) if (own(pos, j, p) && pipOf(j, p) > pip) farther = true;
        if (!farther) res.push({ from: i, to: 'off', die: d });
      }
    }
  }
  return res;
}

function applyStep(pos: Pos, p: PlayerIndex, m: BgStep): Pos {
  const n: Pos = { points: [...pos.points], bar: [...pos.bar] as [number, number], off: [...pos.off] as [number, number] };
  if (m.from === 'bar') n.bar[p]--;
  else n.points[m.from] -= sign(p);
  if (m.to === 'off') n.off[p]++;
  else {
    if (n.points[m.to] * sign(p) === -1) {
      // Hit a blot.
      n.points[m.to] = 0;
      n.bar[other(p)]++;
    }
    n.points[m.to] += sign(p);
  }
  return n;
}

/** Legal next steps, enforcing "use as many dice as possible, and the larger one if only one can be used". */
export function backgammonLegal(pos: Pos, p: PlayerIndex, dice: number[]): BgStep[] {
  if (!dice.length) return [];
  let best = 0;
  const firsts = new Map<string, { step: BgStep; depth: number }>();
  const dfs = (cur: Pos, remaining: number[], depth: number, first: BgStep | null) => {
    if (depth > best) best = depth;
    if (first) {
      const k = `${first.from}>${first.to}>${first.die}`;
      const prevDepth = firsts.get(k)?.depth ?? -1;
      if (depth > prevDepth) firsts.set(k, { step: first, depth });
    }
    if (!remaining.length) return;
    const tried = new Set<number>();
    for (let i = 0; i < remaining.length; i++) {
      const d = remaining[i];
      if (tried.has(d)) continue;
      tried.add(d);
      const rest = remaining.filter((_, j) => j !== i);
      const seen = new Set<string>();
      for (const m of movesForDie(cur, p, d)) {
        const next = applyStep(cur, p, m);
        const sig = next.points.join(',') + '|' + next.bar.join(',') + '|' + next.off.join(',');
        if (seen.has(sig)) continue;
        seen.add(sig);
        // Bearing off the last checker wins immediately – that counts as using every die.
        if (next.off[p] === 15) dfs(next, [], depth + 1 + rest.length, first ?? m);
        else dfs(next, rest, depth + 1, first ?? m);
      }
    }
  };
  dfs(pos, dice, 0, null);
  let steps = [...firsts.values()].filter((f) => f.depth === best).map((f) => f.step);
  if (best === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const hi = Math.max(...dice);
    if (steps.some((s) => s.die === hi)) steps = steps.filter((s) => s.die === hi);
  }
  return steps;
}

const fromSchema = z.union([z.literal('bar'), z.number().int().min(0).max(23)]);
const toSchema = z.union([z.literal('off'), z.number().int().min(0).max(23)]);

function nextTurn(s: BackgammonState, p: PlayerIndex) {
  s.turn = other(p);
  s.phase = 'roll';
  s.dice = [];
}

export const backgammon: GameModule<BackgammonState, BackgammonState, BackgammonMove> = {
  type: 'backgammon',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('roll') }).strict(),
    z.object({ type: z.literal('move'), from: fromSchema, to: toSchema }).strict(),
  ]),
  create(_o, starter, seed) {
    const points = Array(24).fill(0);
    // Player 1
    points[23] = 2; points[12] = 5; points[7] = 3; points[5] = 5;
    // Player 2 (mirror)
    points[0] = -2; points[11] = -5; points[16] = -3; points[18] = -5;
    return { ...baseState(starter), rng: seed ?? 1, points, bar: [0, 0], off: [0, 0], phase: 'roll', dice: [], rolled: [], lastMoves: [], message: null };
  },
  applyMove(prev, player, move) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    const s = clone(prev);
    if (move.type === 'roll') {
      if (s.phase !== 'roll') return fail('You already rolled – move your checkers.');
      const a = randInt(s, 6) + 1;
      const b = randInt(s, 6) + 1;
      s.rolled = [a, b];
      s.dice = a === b ? [a, a, a, a] : [a, b];
      s.phase = 'move';
      s.lastMoves = [];
      s.message = null;
      if (!backgammonLegal(s, player, s.dice).length) {
        s.message = `No legal moves with ${a}-${b}.`;
        nextTurn(s, player);
      }
      return ok(s);
    }
    if (s.phase !== 'move') return fail('Roll the dice first.');
    const legal = backgammonLegal(s, player, s.dice);
    const step = legal.find((m) => m.from === move.from && m.to === move.to);
    if (!step) return fail('That move isn’t allowed with your dice.');
    const next = applyStep(s, player, step);
    s.points = next.points;
    s.bar = next.bar;
    s.off = next.off;
    s.dice.splice(s.dice.indexOf(step.die), 1);
    s.lastMoves.push(step);
    s.moveCount++;
    if (s.off[player] === 15) {
      const opp = other(player);
      let mult = 1;
      if (s.off[opp] === 0) {
        mult = 2;
        const inWinnerHome = s.points.some((v, i) => v * sign(opp) > 0 && pipOf(i, player) <= 6);
        if (s.bar[opp] > 0 || inWinnerHome) mult = 3;
      }
      s.scores[player] = mult;
      s.message = mult === 3 ? 'Backgammon!' : mult === 2 ? 'Gammon!' : null;
      return ok(finishWith(s, player));
    }
    if (!s.dice.length || !backgammonLegal(s, player, s.dice).length) nextTurn(s, player);
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => (s.scores[s.winner!] === 3 ? 'Backgammon (×3)' : s.scores[s.winner!] === 2 ? 'Gammon (×2)' : 'Single game'),
};
