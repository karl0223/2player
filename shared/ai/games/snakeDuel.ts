import { SNAKE, type SnakeDir, type SnakeDuelState } from '../../game-rules';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

const VEC: Record<SnakeDir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP: Record<SnakeDir, SnakeDir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const N = SNAKE.SIZE;
const k = (x: number, y: number) => y * N + x;

/** Cells reachable from (x,y) through free space (capped). */
function flood(blocked: Set<number>, x: number, y: number, cap: number) {
  const seen = new Set([k(x, y)]);
  const q = [[x, y]];
  while (q.length && seen.size < cap) {
    const [cx, cy] = q.shift()!;
    for (const [dx, dy] of Object.values(VEC)) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N || blocked.has(k(nx, ny)) || seen.has(k(nx, ny))) continue;
      seen.add(k(nx, ny));
      q.push([nx, ny]);
    }
  }
  return seen.size;
}

/** BFS distance to the nearest food. */
function foodDist(blocked: Set<number>, foods: [number, number][], x: number, y: number) {
  const goal = new Set(foods.map(([fx, fy]) => k(fx, fy)));
  const seen = new Set([k(x, y)]);
  let frontier = [[x, y]];
  for (let d = 0; frontier.length && d < N * 2; d++) {
    const next: number[][] = [];
    for (const [cx, cy] of frontier) {
      if (goal.has(k(cx, cy))) return d;
      for (const [dx, dy] of Object.values(VEC)) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || blocked.has(k(nx, ny)) || seen.has(k(nx, ny))) continue;
        seen.add(k(nx, ny));
        next.push([nx, ny]);
      }
    }
    frontier = next;
  }
  return 99;
}

export const snakeDuelAI: GameAI<SnakeDuelState, never> = {
  delay: () => null,
  choose: () => null,
  control({ view, me, difficulty, random, memory }) {
    const sn = view.snakes[me];
    if (view.finished || !sn.alive || view.countdownMs > 0) return null;
    const head = sn.body[0];
    const stamp = `${view.round}:${head[0]},${head[1]}:${sn.body.length}`;
    if (memory.stamp === stamp) return null; // decide once per step
    memory.stamp = stamp;
    const foe = view.snakes[me === 0 ? 1 : 0];
    const blocked = new Set<number>();
    for (const s of view.snakes) s.body.forEach(([x, y], i) => i < s.body.length - 1 && blocked.add(k(x, y)));
    // Cells the opponent's head could move into next step are risky (head-on).
    const danger = new Set<number>();
    if (foe.alive) for (const [dx, dy] of Object.values(VEC)) danger.add(k(foe.body[0][0] + dx, foe.body[0][1] + dy));
    const options = (Object.keys(VEC) as SnakeDir[]).filter((d) => d !== OPP[sn.dir]);
    const safe = options.filter((d) => {
      const nx = head[0] + VEC[d][0];
      const ny = head[1] + VEC[d][1];
      return nx >= 0 && ny >= 0 && nx < N && ny < N && !blocked.has(k(nx, ny));
    });
    let dir: SnakeDir | null;
    if (difficulty === 'easy') {
      const pool = random() < 0.85 ? safe : options;
      const f = view.foods[0];
      dir = random() < 0.2 || !f ? (pool.length ? pickOne(random, pool) : sn.dir) : argmax(random, pool.length ? pool : options, (d) => -(Math.abs(head[0] + VEC[d][0] - f[0]) + Math.abs(head[1] + VEC[d][1] - f[1])));
    } else {
      dir = argmax(random, safe.length ? safe : options, (d) => {
        const nx = head[0] + VEC[d][0];
        const ny = head[1] + VEC[d][1];
        if (!safe.includes(d)) return -1e6;
        blocked.add(k(nx, ny));
        const space = flood(blocked, nx, ny, sn.body.length * 3);
        blocked.delete(k(nx, ny));
        const trapped = space < sn.body.length + 2 ? -5000 : 0;
        const food = foodDist(blocked, view.foods, nx, ny);
        const risk = danger.has(k(nx, ny)) ? (difficulty === 'hard' ? -800 : -200) : 0;
        return trapped + risk - food * 10 + (difficulty === 'hard' ? Math.min(space, 60) : 0);
      });
    }
    return dir && dir !== sn.dir ? { dir } : null;
  },
};
