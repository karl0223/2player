import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, randInt, type GameModule } from './common';

export const MAKE24_TARGET_WINS = 5;

/* --------------------------- Exact rational arithmetic --------------------------- */
interface Q {
  n: number;
  d: number;
}
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const q = (n: number, d = 1): Q => {
  if (d === 0) throw new Error('Division by zero');
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g, d: (s * d) / g };
};
const ops = {
  '+': (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d),
  '-': (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d),
  '*': (a: Q, b: Q) => q(a.n * b.n, a.d * b.d),
  '/': (a: Q, b: Q) => q(a.n * b.d, a.d * b.n),
};

/** Can these numbers make 24? Returns one solution string or null. */
export function solve24(nums: number[]): string | null {
  const search = (items: { v: Q; e: string }[]): string | null => {
    if (items.length === 1) return items[0].v.n === 24 && items[0].v.d === 1 ? items[0].e : null;
    for (let i = 0; i < items.length; i++)
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const rest = items.filter((_, k) => k !== i && k !== j);
        for (const op of ['+', '-', '*', '/'] as const) {
          if ((op === '+' || op === '*') && i > j) continue;
          let v: Q;
          try {
            v = ops[op](items[i].v, items[j].v);
          } catch {
            continue;
          }
          const r = search([...rest, { v, e: `(${items[i].e} ${op === '*' ? '×' : op === '/' ? '÷' : op} ${items[j].e})` }]);
          if (r) return r;
        }
      }
    return null;
  };
  const r = search(nums.map((n) => ({ v: q(n), e: String(n) })));
  return r ? r.replace(/^\((.*)\)$/, '$1') : null;
}

/**
 * Safely evaluate a player's expression: numbers, + - * / × ÷ and brackets only.
 * Returns the value and the numbers used, or an error.
 */
export function evaluate24(expr: string): { value: Q; numbers: number[] } | { error: string } {
  const src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/x/gi, '*');
  const tokens = src.match(/\d+|[+\-*/()]|\S/g) ?? [];
  if (tokens.some((t) => !/^(\d+|[+\-*/()])$/.test(t))) return { error: 'Use only numbers, + − × ÷ and brackets.' };
  let i = 0;
  const numbers: number[] = [];
  const peek = () => tokens[i];
  const expect = (t: string) => {
    if (tokens[i] !== t) throw new Error(`Expected “${t}”`);
    i++;
  };
  const primary = (): Q => {
    const t = peek();
    if (t === '(') {
      i++;
      const v = exprP();
      expect(')');
      return v;
    }
    if (t && /^\d+$/.test(t)) {
      i++;
      numbers.push(Number(t));
      return q(Number(t));
    }
    throw new Error('Incomplete expression');
  };
  const term = (): Q => {
    let v = primary();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[i++] as '*' | '/';
      v = ops[op](v, primary());
    }
    return v;
  };
  const exprP = (): Q => {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[i++] as '+' | '-';
      v = ops[op](v, term());
    }
    return v;
  };
  try {
    const value = exprP();
    if (i !== tokens.length) return { error: 'Check your brackets.' };
    return { value, numbers };
  } catch (e) {
    return { error: e instanceof Error && e.message === 'Division by zero' ? 'You can’t divide by zero.' : 'That expression isn’t complete.' };
  }
}

export interface Make24State extends BaseGameState {
  numbers: number[];
  round: number;
  skipVotes: [boolean, boolean];
  last: { player: PlayerIndex | null; expression: string; numbers: number[] } | null;
}

export type Make24Move = { type: 'solve'; expression: string } | { type: 'skip' };

function deal(s: Make24State) {
  for (;;) {
    const nums = Array.from({ length: 4 }, () => randInt(s, 10) + 1);
    if (solve24(nums)) {
      s.numbers = nums;
      s.skipVotes = [false, false];
      return;
    }
  }
}

const sameMultiset = (a: number[], b: number[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export const make24: GameModule<Make24State, Make24State, Make24Move> = {
  type: 'make-24',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('solve'), expression: z.string().min(1).max(60) }).strict(),
    z.object({ type: z.literal('skip') }).strict(),
  ]),
  create(_o, starter, seed) {
    const s: Make24State = { ...baseState(starter, null), rng: seed ?? 1, numbers: [], round: 1, skipVotes: [false, false], last: null };
    deal(s);
    return s;
  },
  applyMove(prev, player, move) {
    if (prev.finished) return fail('The match is already over.');
    const s = clone(prev);
    if (move.type === 'skip') {
      s.skipVotes[player] = true;
      if (s.skipVotes[0] && s.skipVotes[1]) {
        s.last = { player: null, expression: solve24(s.numbers)!, numbers: s.numbers };
        s.round++;
        deal(s);
      }
      return ok(s);
    }
    const res = evaluate24(move.expression);
    if ('error' in res) return fail(res.error);
    if (!sameMultiset(res.numbers, s.numbers)) return fail(`Use each of ${s.numbers.join(', ')} exactly once.`);
    if (!(res.value.n === 24 && res.value.d === 1)) return fail(`That makes ${res.value.d === 1 ? res.value.n : `${res.value.n}/${res.value.d}`}, not 24.`);
    s.scores[player]++;
    s.moveCount++;
    s.last = { player, expression: move.expression.replace(/\*/g, '×').replace(/\//g, '÷'), numbers: s.numbers };
    if (s.scores[player] >= MAKE24_TARGET_WINS) return ok(finishWith(s, player));
    s.round++;
    deal(s);
    return ok(s);
  },
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} rounds`,
};
