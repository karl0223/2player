import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, type GameModule } from './common';
import { awardPoint, clamp, frozen, safeDt, type ArcadeState } from './arcadeCommon';

/** Vertical table; Player 1 defends the bottom goal and attacks the top one. */
export const HOCKEY = { W: 60, H: 100, GOAL_W: 22, MALLET_R: 4.5, PUCK_R: 3, TARGET: 7, MALLET_SPEED: 150, MAX_PUCK: 130, FRICTION: 0.55, RESTITUTION: 0.92 };

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface AirHockeyState extends ArcadeState {
  mallets: [Body, Body];
  targets: [{ x: number; y: number }, { x: number; y: number }];
  puck: Body;
}

const home = (p: PlayerIndex) => ({ x: HOCKEY.W / 2, y: p === 0 ? HOCKEY.H - 12 : 12 });
const halfY = (p: PlayerIndex): [number, number] =>
  p === 0 ? [HOCKEY.H / 2 + HOCKEY.MALLET_R, HOCKEY.H - HOCKEY.MALLET_R] : [HOCKEY.MALLET_R, HOCKEY.H / 2 - HOCKEY.MALLET_R];

function resetPuck(s: AirHockeyState, side: PlayerIndex) {
  s.puck = { x: HOCKEY.W / 2, y: side === 0 ? HOCKEY.H * 0.68 : HOCKEY.H * 0.32, vx: 0, vy: 0 };
}

export const airHockey: GameModule<AirHockeyState, AirHockeyState, never> = {
  type: 'air-hockey',
  moveSchema: z.never(),
  create(_o, starter) {
    const s: AirHockeyState = {
      ...baseState(starter, null),
      countdownMs: 3000,
      banner: 'Get ready…',
      clock: 0,
      mallets: [{ ...home(0), vx: 0, vy: 0 }, { ...home(1), vx: 0, vy: 0 }],
      targets: [home(0), home(1)],
      puck: { x: 30, y: 50, vx: 0, vy: 0 },
    };
    resetPuck(s, starter);
    return s;
  },
  applyMove: () => fail('Use the mallet controls.'),
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} goals`,
  realtime: {
    inputSchema: z.object({ x: z.number().finite(), y: z.number().finite() }).strict(),
    applyInput(s, p, input) {
      const { x, y } = input as { x: number; y: number };
      const [lo, hi] = halfY(p);
      s.targets[p] = { x: clamp(x, HOCKEY.MALLET_R, HOCKEY.W - HOCKEY.MALLET_R), y: clamp(y, lo, hi) };
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      const dt = safeDt(dtMs);
      s.clock += dtMs;
      const steps = 4;
      const h = dt / steps;
      const isFrozen = frozen(s, dtMs);
      for (let i = 0; i < steps; i++) {
        // Mallets chase their targets.
        for (const p of [0, 1] as PlayerIndex[]) {
          const m = s.mallets[p];
          const t = s.targets[p];
          const dx = t.x - m.x;
          const dy = t.y - m.y;
          const d = Math.hypot(dx, dy);
          const step = Math.min(d, HOCKEY.MALLET_SPEED * h);
          const nx = d ? m.x + (dx / d) * step : m.x;
          const ny = d ? m.y + (dy / d) * step : m.y;
          m.vx = (nx - m.x) / h;
          m.vy = (ny - m.y) / h;
          m.x = nx;
          m.y = ny;
        }
        if (isFrozen) continue;
        const pk = s.puck;
        pk.x += pk.vx * h;
        pk.y += pk.vy * h;
        const decay = Math.exp(-HOCKEY.FRICTION * h);
        pk.vx *= decay;
        pk.vy *= decay;
        // Side walls
        if (pk.x < HOCKEY.PUCK_R || pk.x > HOCKEY.W - HOCKEY.PUCK_R) {
          pk.x = clamp(pk.x, HOCKEY.PUCK_R, HOCKEY.W - HOCKEY.PUCK_R);
          pk.vx = -pk.vx * HOCKEY.RESTITUTION;
        }
        // End walls with goal mouths
        const inMouth = Math.abs(pk.x - HOCKEY.W / 2) < HOCKEY.GOAL_W / 2 - HOCKEY.PUCK_R * 0.3;
        if (!inMouth && (pk.y < HOCKEY.PUCK_R || pk.y > HOCKEY.H - HOCKEY.PUCK_R)) {
          pk.y = clamp(pk.y, HOCKEY.PUCK_R, HOCKEY.H - HOCKEY.PUCK_R);
          pk.vy = -pk.vy * HOCKEY.RESTITUTION;
        }
        if (pk.y < -HOCKEY.PUCK_R || pk.y > HOCKEY.H + HOCKEY.PUCK_R) {
          const scorer: PlayerIndex = pk.y < 0 ? 0 : 1;
          if (!awardPoint(s, scorer, HOCKEY.TARGET, 'GOAL!', 1000)) resetPuck(s, scorer === 0 ? 1 : 0);
          return true;
        }
        // Mallet ↔ puck
        for (const m of s.mallets) {
          const dx = pk.x - m.x;
          const dy = pk.y - m.y;
          const d = Math.hypot(dx, dy);
          const minD = HOCKEY.MALLET_R + HOCKEY.PUCK_R;
          if (d < minD && d > 0) {
            const nx = dx / d;
            const ny = dy / d;
            pk.x = m.x + nx * minD;
            pk.y = m.y + ny * minD;
            const rvx = pk.vx - m.vx;
            const rvy = pk.vy - m.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              pk.vx -= (1 + HOCKEY.RESTITUTION) * vn * nx;
              pk.vy -= (1 + HOCKEY.RESTITUTION) * vn * ny;
            }
            const sp = Math.hypot(pk.vx, pk.vy);
            if (sp > HOCKEY.MAX_PUCK) {
              pk.vx *= HOCKEY.MAX_PUCK / sp;
              pk.vy *= HOCKEY.MAX_PUCK / sp;
            }
          }
        }
      }
      return true;
    },
  },
};
