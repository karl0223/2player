import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, other, type GameModule } from './common';
import { approach, awardPoint, clamp, frozen, safeDt, type ArcadeState } from './arcadeCommon';

/** Vertical field: Player 1's paddle at the bottom, Player 2's at the top. */
export const PONG = { W: 60, H: 100, PADDLE_W: 14, PADDLE_H: 2, Y: [94, 6] as const, BALL_R: 1.5, TARGET: 7, PADDLE_SPEED: 95, START_SPEED: 48, MAX_SPEED: 115 };

export interface PongState extends ArcadeState {
  paddles: [number, number];
  targets: [number, number];
  ball: { x: number; y: number; vx: number; vy: number };
  hits: number;
}

function serve(s: PongState, toward: PlayerIndex) {
  const angle = ((s.clock % 7) / 7 - 0.5) * 0.9; // deterministic variety
  const dir = toward === 0 ? 1 : -1;
  s.ball = { x: PONG.W / 2, y: PONG.H / 2, vx: Math.sin(angle) * PONG.START_SPEED, vy: Math.cos(angle) * PONG.START_SPEED * dir };
  s.hits = 0;
}

export const pong: GameModule<PongState, PongState, never> = {
  type: 'pong',
  moveSchema: z.never(),
  create(_o, starter) {
    const s: PongState = { ...baseState(starter, null), countdownMs: 3000, banner: 'Get ready…', clock: 0, paddles: [30, 30], targets: [30, 30], ball: { x: 30, y: 50, vx: 0, vy: 0 }, hits: 0 };
    serve(s, other(starter));
    return s;
  },
  applyMove: () => fail('Use the paddle controls.'),
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]}`,
  realtime: {
    inputSchema: z.object({ x: z.number().finite() }).strict(),
    applyInput(s, p, input) {
      s.targets[p] = clamp((input as { x: number }).x, PONG.PADDLE_W / 2, PONG.W - PONG.PADDLE_W / 2);
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      const dt = safeDt(dtMs);
      s.clock += dtMs;
      for (const p of [0, 1] as PlayerIndex[]) s.paddles[p] = approach(s.paddles[p], s.targets[p], PONG.PADDLE_SPEED * dt);
      if (frozen(s, dtMs)) return true;
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        const b = s.ball;
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;
        if (b.x < PONG.BALL_R || b.x > PONG.W - PONG.BALL_R) {
          b.x = clamp(b.x, PONG.BALL_R, PONG.W - PONG.BALL_R);
          b.vx = -b.vx;
        }
        for (const p of [0, 1] as PlayerIndex[]) {
          const py = PONG.Y[p];
          const movingToward = p === 0 ? b.vy > 0 : b.vy < 0;
          const edge = p === 0 ? py - PONG.PADDLE_H / 2 - PONG.BALL_R : py + PONG.PADDLE_H / 2 + PONG.BALL_R;
          const crossed = p === 0 ? b.y >= edge && b.y <= py + PONG.PADDLE_H : b.y <= edge && b.y >= py - PONG.PADDLE_H;
          if (movingToward && crossed && Math.abs(b.x - s.paddles[p]) <= PONG.PADDLE_W / 2 + PONG.BALL_R) {
            const off = clamp((b.x - s.paddles[p]) / (PONG.PADDLE_W / 2), -1, 1);
            const speed = Math.min(PONG.MAX_SPEED, Math.hypot(b.vx, b.vy) * 1.06);
            const ang = off * (Math.PI / 3);
            b.vx = Math.sin(ang) * speed;
            b.vy = Math.cos(ang) * speed * (p === 0 ? -1 : 1);
            b.y = edge;
            s.hits++;
          }
        }
        if (b.y > PONG.H + PONG.BALL_R || b.y < -PONG.BALL_R) {
          const scorer: PlayerIndex = b.y > PONG.H ? 1 : 0;
          if (!awardPoint(s, scorer, PONG.TARGET, 'Point!')) serve(s, other(scorer));
          return true;
        }
      }
      return true;
    },
  },
};

