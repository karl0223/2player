import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, finishByScore, finishWith, other, type GameModule } from './common';
import { approach, clamp, frozen, safeDt, type ArcadeState } from './arcadeCommon';

/** Vertical field: Player 1's paddle at the bottom, Player 2's at the top, bricks in the middle. */
export const BRICK = {
  W: 60, H: 100, PADDLE_W: 12, PADDLE_H: 2, Y: [95, 5] as const, BALL_R: 1.3, SPEED: 54, PADDLE_SPEED: 100, LIVES: 3,
  ROWS: 6, COLS: 10, TOP: 38, BRICK_H: 3.4, GAP: 0.6, LAUNCH_MS: 1200,
};
export const brickRect = (i: number) => {
  const row = Math.floor(i / BRICK.COLS);
  const col = i % BRICK.COLS;
  const w = BRICK.W / BRICK.COLS;
  return { x: col * w + BRICK.GAP / 2, y: BRICK.TOP + row * (BRICK.BRICK_H + BRICK.GAP), w: w - BRICK.GAP, h: BRICK.BRICK_H };
};

export interface BrickBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  attachedMs: number;
}

export interface BrickBreakerState extends ArcadeState {
  paddles: [number, number];
  targets: [number, number];
  balls: [BrickBall, BrickBall];
  bricks: boolean[];
  lives: [number, number];
}

const attachedBall = (p: PlayerIndex): BrickBall => ({ x: BRICK.W / 2, y: p === 0 ? BRICK.Y[0] - 2.5 : BRICK.Y[1] + 2.5, vx: 0, vy: 0, attachedMs: BRICK.LAUNCH_MS });

export const brickBreaker: GameModule<BrickBreakerState, BrickBreakerState, never> = {
  type: 'brick-breaker',
  moveSchema: z.never(),
  create: (_o, starter) => ({
    ...baseState(starter, null),
    countdownMs: 3000,
    banner: 'Get ready…',
    clock: 0,
    paddles: [30, 30],
    targets: [30, 30],
    balls: [attachedBall(0), attachedBall(1)],
    bricks: Array(BRICK.ROWS * BRICK.COLS).fill(true),
    lives: [BRICK.LIVES, BRICK.LIVES],
  }),
  applyMove: () => fail('Use the paddle controls.'),
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} bricks`,
  realtime: {
    inputSchema: z.object({ x: z.number().finite() }).strict(),
    applyInput(s, p, input) {
      s.targets[p] = clamp((input as { x: number }).x, BRICK.PADDLE_W / 2, BRICK.W - BRICK.PADDLE_W / 2);
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      const dt = safeDt(dtMs);
      s.clock += dtMs;
      for (const p of [0, 1] as PlayerIndex[]) s.paddles[p] = approach(s.paddles[p], s.targets[p], BRICK.PADDLE_SPEED * dt);
      const isFrozen = frozen(s, dtMs);
      const steps = 3;
      for (const owner of [0, 1] as PlayerIndex[]) {
        const b = s.balls[owner];
        if (b.attachedMs > 0) {
          b.x = s.paddles[owner];
          if (isFrozen) continue;
          b.attachedMs -= dtMs;
          if (b.attachedMs <= 0) {
            const ang = ((s.clock % 11) / 11 - 0.5) * 0.8;
            b.vx = Math.sin(ang) * BRICK.SPEED;
            b.vy = Math.cos(ang) * BRICK.SPEED * (owner === 0 ? -1 : 1);
          }
          continue;
        }
        if (isFrozen) continue;
        for (let i = 0; i < steps; i++) {
          b.x += (b.vx * dt) / steps;
          b.y += (b.vy * dt) / steps;
          if (b.x < BRICK.BALL_R || b.x > BRICK.W - BRICK.BALL_R) {
            b.x = clamp(b.x, BRICK.BALL_R, BRICK.W - BRICK.BALL_R);
            b.vx = -b.vx;
          }
          // Paddles (either one returns either ball)
          for (const p of [0, 1] as PlayerIndex[]) {
            const py = BRICK.Y[p];
            const toward = p === 0 ? b.vy > 0 : b.vy < 0;
            const edge = p === 0 ? py - BRICK.PADDLE_H / 2 - BRICK.BALL_R : py + BRICK.PADDLE_H / 2 + BRICK.BALL_R;
            const crossed = p === 0 ? b.y >= edge && b.y <= py + BRICK.PADDLE_H : b.y <= edge && b.y >= py - BRICK.PADDLE_H;
            if (toward && crossed && Math.abs(b.x - s.paddles[p]) <= BRICK.PADDLE_W / 2 + BRICK.BALL_R) {
              const off = clamp((b.x - s.paddles[p]) / (BRICK.PADDLE_W / 2), -1, 1);
              const ang = off * (Math.PI / 3);
              b.vx = Math.sin(ang) * BRICK.SPEED;
              b.vy = Math.cos(ang) * BRICK.SPEED * (p === 0 ? -1 : 1);
              b.y = edge;
            }
          }
          // Bricks: break one per sub-step
          for (let k = 0; k < s.bricks.length; k++) {
            if (!s.bricks[k]) continue;
            const r = brickRect(k);
            const nx = clamp(b.x, r.x, r.x + r.w);
            const ny = clamp(b.y, r.y, r.y + r.h);
            if (Math.hypot(b.x - nx, b.y - ny) <= BRICK.BALL_R) {
              s.bricks[k] = false;
              s.scores[owner]++;
              const overlapX = Math.min(b.x + BRICK.BALL_R - r.x, r.x + r.w - (b.x - BRICK.BALL_R));
              const overlapY = Math.min(b.y + BRICK.BALL_R - r.y, r.y + r.h - (b.y - BRICK.BALL_R));
              if (overlapX < overlapY) b.vx = -b.vx;
              else b.vy = -b.vy;
              break;
            }
          }
          // Out at an end: that end's player loses a life.
          if (b.y > BRICK.H + BRICK.BALL_R || b.y < -BRICK.BALL_R) {
            const loser: PlayerIndex = b.y > BRICK.H ? 0 : 1;
            s.lives[loser]--;
            s.balls[owner] = attachedBall(owner);
            s.banner = `${loser === 0 ? 'Player 1' : 'Player 2'} lost a life`;
            if (s.lives[loser] <= 0) {
              s.banner = 'Out of lives!';
              finishWith(s, other(loser));
              return true;
            }
            break;
          }
        }
      }
      if (s.bricks.every((x) => !x)) {
        finishByScore(s);
        return true;
      }
      if (s.banner && s.countdownMs === 0 && s.clock % 2000 < dtMs) s.banner = null;
      return true;
    },
  },
};
