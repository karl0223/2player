import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, randInt, type GameModule } from './common';
import { awardPoint, frozen, type ArcadeState } from './arcadeCommon';

export const SNAKE = { SIZE: 24, STEP_MS: 115, FOODS: 3, ROUNDS_TO_WIN: 2 };
export type SnakeDir = 'up' | 'down' | 'left' | 'right';
const VEC: Record<SnakeDir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPPOSITE: Record<SnakeDir, SnakeDir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export interface Snake {
  body: [number, number][];
  dir: SnakeDir;
  queue: SnakeDir[];
  alive: boolean;
}

export interface SnakeDuelState extends ArcadeState {
  snakes: [Snake, Snake];
  foods: [number, number][];
  acc: number;
  round: number;
}

function spawnFood(s: SnakeDuelState) {
  const taken = new Set([...s.snakes[0].body, ...s.snakes[1].body, ...s.foods].map(([x, y]) => `${x},${y}`));
  for (let tries = 0; tries < 500; tries++) {
    const x = randInt(s, SNAKE.SIZE);
    const y = randInt(s, SNAKE.SIZE);
    if (!taken.has(`${x},${y}`)) {
      s.foods.push([x, y]);
      return;
    }
  }
}

function resetRound(s: SnakeDuelState) {
  s.snakes = [
    { body: [[5, 18], [5, 19], [5, 20]], dir: 'up', queue: [], alive: true },
    { body: [[18, 5], [18, 4], [18, 3]], dir: 'down', queue: [], alive: true },
  ];
  s.foods = [];
  for (let i = 0; i < SNAKE.FOODS; i++) spawnFood(s);
  s.acc = 0;
}

export const snakeDuel: GameModule<SnakeDuelState, SnakeDuelState, never> = {
  type: 'snake-duel',
  moveSchema: z.never(),
  create(_o, starter, seed) {
    const s = { ...baseState(starter, null), rng: seed ?? 1, countdownMs: 3000, banner: 'Get ready…', clock: 0, round: 1 } as SnakeDuelState;
    resetRound(s);
    return s;
  },
  applyMove: () => fail('Use the direction controls.'),
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} rounds`,
  realtime: {
    inputSchema: z.object({ dir: z.enum(['up', 'down', 'left', 'right']) }).strict(),
    applyInput(s, p, input) {
      const dir = (input as { dir: SnakeDir }).dir;
      const sn = s.snakes[p];
      const last = sn.queue[sn.queue.length - 1] ?? sn.dir;
      if (dir === last || dir === OPPOSITE[last] || sn.queue.length >= 3) return;
      sn.queue.push(dir);
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      s.clock += dtMs;
      if (frozen(s, dtMs)) {
        if (s.countdownMs === 0 && (!s.snakes[0].alive || !s.snakes[1].alive)) {
          s.round++;
          resetRound(s);
        }
        return true;
      }
      s.acc += dtMs;
      if (s.acc < SNAKE.STEP_MS) return false;
      s.acc -= SNAKE.STEP_MS;
      // Move both snakes simultaneously.
      const heads: [number, number][] = [];
      const grows: boolean[] = [];
      for (const sn of s.snakes) {
        const next = sn.queue.shift();
        if (next && next !== OPPOSITE[sn.dir]) sn.dir = next;
        const [dx, dy] = VEC[sn.dir];
        const head: [number, number] = [sn.body[0][0] + dx, sn.body[0][1] + dy];
        heads.push(head);
        grows.push(s.foods.some(([fx, fy]) => fx === head[0] && fy === head[1]));
      }
      s.snakes.forEach((sn, i) => {
        sn.body.unshift(heads[i]);
        if (!grows[i]) sn.body.pop();
      });
      const occupied = (x: number, y: number, skipHeadOf: number) =>
        s.snakes.some((sn, i) => sn.body.some(([bx, by], k) => !(i === skipHeadOf && k === 0) && bx === x && by === y));
      s.snakes.forEach((sn, i) => {
        const [x, y] = sn.body[0];
        if (x < 0 || y < 0 || x >= SNAKE.SIZE || y >= SNAKE.SIZE || occupied(x, y, i)) sn.alive = false;
      });
      // Eat food
      s.foods = s.foods.filter(([fx, fy]) => !heads.some(([hx, hy]) => hx === fx && hy === fy));
      while (s.foods.length < SNAKE.FOODS) spawnFood(s);
      const [a, b] = [s.snakes[0].alive, s.snakes[1].alive];
      if (!a || !b) {
        if (!a && !b) {
          s.banner = 'Both crashed – round replayed';
          s.countdownMs = 1500;
        } else {
          const winner: PlayerIndex = a ? 0 : 1;
          awardPoint(s, winner, SNAKE.ROUNDS_TO_WIN, `Round ${s.round} to ${winner === 0 ? 'Player 1' : 'Player 2'}`, 1500);
        }
      }
      return true;
    },
  },
};
