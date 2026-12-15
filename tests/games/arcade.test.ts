import { describe, expect, it } from 'vitest';
import {
  airHockey,
  ARENA,
  battleArena,
  BRICK,
  brickBreaker,
  getGameModule,
  HOCKEY,
  pong,
  PONG,
  racing,
  RACE,
  snakeDuel,
  SNAKE,
  tankBattle,
  TANK,
  TRACK,
} from '../../shared/game-rules';
import type { BaseGameState, GameType } from '../../shared/types';

/** Run the simulation for `ms` in 33 ms frames. */
function run<S extends BaseGameState>(type: GameType, s: S, ms: number, each?: (s: S) => void) {
  const rt = getGameModule(type).realtime!;
  for (let t = 0; t < ms && !s.finished; t += 33) {
    each?.(s);
    rt.tick(s, 33);
  }
  return s;
}
const input = (type: GameType, s: BaseGameState, p: 0 | 1, v: unknown) => {
  const rt = getGameModule(type).realtime!;
  rt.applyInput(s, p, rt.inputSchema.parse(v));
};

describe('Pong', () => {
  it('waits for the countdown, then the ball moves', () => {
    const s = pong.create({}, 0);
    const y0 = s.ball.y;
    run('pong', s, 2000);
    expect(s.ball.y).toBe(y0);
    run('pong', s, 1500);
    expect(s.ball.y).not.toBe(y0);
  });
  it('paddles follow input and return the ball; a missed ball scores for the other side', () => {
    const s = pong.create({}, 0);
    // Perfect defender for P1 (bottom), nobody at the top → P1 scores.
    run('pong', s, 60_000, (st) => input('pong', st, 0, { x: st.ball.x }));
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.scores[0]).toBe(PONG.TARGET);
  });
  it('rejects malformed input', () => {
    expect(pong.realtime!.inputSchema.safeParse({ x: 'left' }).success).toBe(false);
  });
});

describe('Air Hockey', () => {
  it('keeps mallets in their own half and scores goals', () => {
    const s = airHockey.create({}, 0);
    input('air-hockey', s, 0, { x: 30, y: 10 }); // tries to cross into P2's half
    run('air-hockey', s, 4000);
    expect(s.mallets[0].y).toBeGreaterThanOrEqual(HOCKEY.H / 2 + HOCKEY.MALLET_R - 0.01);
    // Strike: puck rests in P1's half (starter 0) – drive through it toward the top goal.
    const t = airHockey.create({}, 0);
    input('air-hockey', t, 1, { x: 6, y: 8 }); // P2's mallet steps aside, leaving the goal open
    run('air-hockey', t, 3100);
    let scored = false;
    run('air-hockey', t, 20_000, (st) => {
      if (st.scores[0] > 0) scored = true;
      // Get behind the puck, then push up through it.
      input('air-hockey', st, 0, { x: st.puck.x, y: st.puck.y + (st.mallets[0].y > st.puck.y + 6 ? -2 : 8) });
    });
    expect(scored || t.scores[0] > 0).toBe(true);
  });
});

describe('Snake Duel', () => {
  it('moves in steps, steers with input and cannot reverse', () => {
    const s = snakeDuel.create({}, 0, 5);
    run('snake-duel', s, 3100);
    const head = [...s.snakes[0].body[0]];
    input('snake-duel', s, 0, { dir: 'down' }); // reverse: ignored
    input('snake-duel', s, 0, { dir: 'right' });
    const rt = snakeDuel.realtime!;
    while (s.snakes[0].body[0][0] === head[0] && s.snakes[0].body[0][1] === head[1]) rt.tick(s, 10);
    expect(s.snakes[0].body[0]).toEqual([head[0] + 1, head[1]]);
  });
  it('crashing into a wall loses the round; two rounds win', () => {
    const s = snakeDuel.create({}, 0, 5);
    // P2 drives straight down into the wall; P1 circles safely.
    const circle = ['right', 'up', 'left', 'down'] as const;
    let k = 0;
    run('snake-duel', s, 60_000, (st) => {
      if (st.clock % (SNAKE.STEP_MS * 2) < 33) input('snake-duel', st, 0, { dir: circle[k++ % 4] });
    });
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
  });
});

describe('Tank Battle', () => {
  it('drives, fires and destroys the enemy over rounds', () => {
    const s = tankBattle.create({}, 0);
    run('tank-battle', s, 3100);
    const start = { ...s.tanks[0] };
    input('tank-battle', s, 0, { mx: 0, my: -1, fire: false });
    run('tank-battle', s, 500);
    expect(s.tanks[0].y).toBeLessThan(start.y);
    // Aim straight at the enemy each frame and keep firing.
    run('tank-battle', s, 120_000, (st) => {
      const [me, foe] = st.tanks;
      input('tank-battle', st, 0, { mx: (foe.x - me.x) / 100, my: (foe.y - me.y) / 100, fire: true });
    });
    expect(s.finished).toBe(true);
    expect(s.scores[0]).toBe(TANK.ROUNDS_TO_WIN);
  });
});

describe('Mini Battle Arena', () => {
  it('attacks deal damage within range and knock-outs score', () => {
    const s = battleArena.create({}, 0, 3);
    run('battle-arena', s, 3100);
    run('battle-arena', s, 60_000, (st) => {
      const [me, foe] = st.fighters;
      const dx = foe.x - me.x;
      const dy = foe.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      input('battle-arena', st, 0, { mx: dx / d, my: dy / d, attack: d < ARENA.ATTACK_RANGE, dash: false });
    });
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
  });
});

describe('Brick Breaker Duel', () => {
  it('auto-launches, breaks bricks for the ball owner, and lives run out', () => {
    const s = brickBreaker.create({}, 0);
    run('brick-breaker', s, 30_000, (st) => input('brick-breaker', st, 0, { x: st.balls[0].vy > 0 ? st.balls[0].x : st.balls[1].x }));
    expect(s.scores[0] + s.scores[1]).toBeGreaterThan(0);
    run('brick-breaker', s, 240_000, (st) => input('brick-breaker', st, 0, { x: (st.balls[0].vy > 0 ? st.balls[0] : st.balls[1]).x }));
    expect(s.finished).toBe(true);
    expect(s.lives[0]).toBeGreaterThan(0);
    expect(s.bricks.length).toBe(BRICK.ROWS * BRICK.COLS);
  });
});

describe('Mini Racing Duel', () => {
  it('counts laps through checkpoints and the first to finish wins', () => {
    const s = racing.create({}, 0);
    // Autopilot for P1: steer toward a point a few segments ahead on the centre line.
    run('racing', s, 300_000, (st) => {
      const c = st.cars[0];
      const target = TRACK[(c.seg + 4) % RACE.SEGMENTS];
      const want = Math.atan2(target.y - c.y, target.x - c.x);
      const diff = Math.atan2(Math.sin(want - c.angle), Math.cos(want - c.angle));
      input('racing', st, 0, { steer: Math.max(-1, Math.min(1, diff * 2)), throttle: 1 });
    });
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.cars[0].lap).toBe(RACE.LAPS);
    expect(s.cars[1].lap).toBe(0);
  });
});
