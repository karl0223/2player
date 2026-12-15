import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, finishWith, type GameModule } from './common';
import { clamp, frozen, safeDt, type ArcadeState } from './arcadeCommon';

/** Portrait track (100 × 140). Centre line is a closed loop of points. */
export const RACE = { W: 100, H: 140, WIDTH: 15, LAPS: 3, ACCEL: 40, MAX: 54, OFF_MAX: 20, TURN: 2.8, DRAG: 0.7, CAR_R: 2.2, SEGMENTS: 72 };

export const TRACK: { x: number; y: number }[] = Array.from({ length: RACE.SEGMENTS }, (_, i) => {
  const t = (i / RACE.SEGMENTS) * Math.PI * 2;
  return {
    x: 50 + 34 * Math.cos(t) + 7 * Math.cos(3 * t),
    y: 70 + 54 * Math.sin(t) - 6 * Math.sin(2 * t),
  };
});
const CHECKPOINTS = [0, 18, 36, 54];

export interface Car {
  x: number;
  y: number;
  angle: number;
  speed: number;
  lap: number;
  /** Next checkpoint index into CHECKPOINTS. */
  next: number;
  seg: number;
  finished: boolean;
  offTrack: boolean;
}

export interface RacingState extends ArcadeState {
  cars: [Car, Car];
  inputs: [{ steer: number; throttle: number }, { steer: number; throttle: number }];
}

/** Nearest centre-line segment and distance from it. */
export function trackInfo(x: number, y: number, hint?: number): { seg: number; dist: number } {
  let best = { seg: 0, dist: Infinity };
  const range = hint === undefined ? [...TRACK.keys()] : Array.from({ length: 13 }, (_, k) => (hint - 6 + k + RACE.SEGMENTS) % RACE.SEGMENTS);
  for (const i of range) {
    const a = TRACK[i];
    const b = TRACK[(i + 1) % RACE.SEGMENTS];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const t = clamp(((x - a.x) * abx + (y - a.y) * aby) / (abx * abx + aby * aby), 0, 1);
    const d = Math.hypot(x - (a.x + abx * t), y - (a.y + aby * t));
    if (d < best.dist) best = { seg: i, dist: d };
  }
  return best;
}

function startCars(): [Car, Car] {
  const a = TRACK[RACE.SEGMENTS - 2];
  const b = TRACK[RACE.SEGMENTS - 1];
  const heading = Math.atan2(TRACK[0].y - b.y, TRACK[0].x - b.x);
  const nx = -Math.sin(heading);
  const ny = Math.cos(heading);
  const car = (side: number): Car => ({ x: a.x + nx * side * 3.6, y: a.y + ny * side * 3.6, angle: heading, speed: 0, lap: 0, next: 1, seg: RACE.SEGMENTS - 2, finished: false, offTrack: false });
  return [car(-1), car(1)];
}

/** Race order key: higher is further ahead. */
export const raceProgress = (c: Car) => c.lap * 1000 + ((c.next + 3) % 4) * 100 + c.seg / 100;

export const racing: GameModule<RacingState, RacingState, never> = {
  type: 'racing',
  moveSchema: z.never(),
  create: (_o, starter) => ({
    ...baseState(starter, null),
    countdownMs: 3500,
    banner: 'Get ready…',
    clock: 0,
    cars: startCars(),
    inputs: [{ steer: 0, throttle: 0 }, { steer: 0, throttle: 0 }],
  }),
  applyMove: () => fail('Use the driving controls.'),
  view: (s) => s,
  summary: (s) => `Won the ${RACE.LAPS}-lap race`,
  realtime: {
    inputSchema: z.object({ steer: z.number().min(-1).max(1), throttle: z.number().min(-1).max(1) }).strict(),
    applyInput(s, p, input) {
      s.inputs[p] = input as { steer: number; throttle: number };
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      const dt = safeDt(dtMs);
      s.clock += dtMs;
      if (frozen(s, dtMs)) return true;
      s.cars.forEach((c, i) => {
        const inp = s.inputs[i];
        const info = trackInfo(c.x, c.y, c.seg);
        c.seg = info.seg;
        c.offTrack = info.dist > RACE.WIDTH / 2;
        const max = c.offTrack ? RACE.OFF_MAX : RACE.MAX;
        if (inp.throttle > 0) c.speed += RACE.ACCEL * inp.throttle * dt;
        else if (inp.throttle < 0) c.speed += (c.speed > 0 ? 70 : 25) * inp.throttle * dt;
        c.speed -= c.speed * RACE.DRAG * dt * (inp.throttle === 0 ? 1.5 : 1);
        if (c.speed > max) c.speed = Math.max(max, c.speed - 80 * dt);
        c.speed = clamp(c.speed, -14, RACE.MAX);
        c.angle += inp.steer * RACE.TURN * dt * clamp(c.speed / 18, -1, 1);
        c.x = clamp(c.x + Math.cos(c.angle) * c.speed * dt, RACE.CAR_R, RACE.W - RACE.CAR_R);
        c.y = clamp(c.y + Math.sin(c.angle) * c.speed * dt, RACE.CAR_R, RACE.H - RACE.CAR_R);
        // Checkpoints in order; passing the start line after all of them completes a lap.
        const cp = CHECKPOINTS[c.next];
        const delta = (c.seg - cp + RACE.SEGMENTS) % RACE.SEGMENTS;
        if (delta <= 5) {
          if (c.next === 0) {
            c.lap++;
            if (c.lap >= RACE.LAPS) c.finished = true;
          }
          c.next = (c.next + 1) % CHECKPOINTS.length;
        }
      });
      const [a, b] = s.cars;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < RACE.CAR_R * 2 && d > 0) {
        const push = (RACE.CAR_R * 2 - d) / 2;
        const nx = (a.x - b.x) / d;
        const ny = (a.y - b.y) / d;
        a.x += nx * push;
        a.y += ny * push;
        b.x -= nx * push;
        b.y -= ny * push;
        a.speed *= 0.85;
        b.speed *= 0.85;
      }
      s.scores = [a.lap, b.lap];
      const done = s.cars.map((c) => c.finished);
      if (done[0] || done[1]) {
        const winner: PlayerIndex = done[0] && done[1] ? (raceProgress(a) >= raceProgress(b) ? 0 : 1) : done[0] ? 0 : 1;
        s.banner = 'Finish!';
        finishWith(s, winner);
      }
      return true;
    },
  },
};
