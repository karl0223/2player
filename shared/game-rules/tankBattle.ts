import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, type GameModule } from './common';
import { awardPoint, clamp, frozen, pointInRect, pushCircleOutOfRect, safeDt, type ArcadeState, type Rect } from './arcadeCommon';

export const TANK = { SIZE: 100, R: 3.6, SPEED: 30, TURN: 3.6, HP: 3, BULLET_SPEED: 72, BULLET_LIFE: 2.3, COOLDOWN: 0.6, ROUNDS_TO_WIN: 3 };

/** Symmetric arena walls. */
export const TANK_WALLS: Rect[] = [
  { x: 20, y: 22, w: 18, h: 4 },
  { x: 62, y: 74, w: 18, h: 4 },
  { x: 46, y: 40, w: 8, h: 20 },
  { x: 14, y: 56, w: 4, h: 18 },
  { x: 82, y: 26, w: 4, h: 18 },
];

export interface Tank {
  x: number;
  y: number;
  angle: number;
  hp: number;
  cooldown: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: PlayerIndex;
  bounces: number;
  life: number;
}

export interface TankInput {
  mx: number;
  my: number;
  fire: boolean;
}

export interface TankBattleState extends ArcadeState {
  tanks: [Tank, Tank];
  bullets: Bullet[];
  inputs: [TankInput, TankInput];
  round: number;
}

const spawn = (): [Tank, Tank] => [
  { x: 12, y: 88, angle: -Math.PI / 2, hp: TANK.HP, cooldown: 0 },
  { x: 88, y: 12, angle: Math.PI / 2, hp: TANK.HP, cooldown: 0 },
];

const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export const tankBattle: GameModule<TankBattleState, TankBattleState, never> = {
  type: 'tank-battle',
  moveSchema: z.never(),
  create: (_o, starter) => ({
    ...baseState(starter, null),
    countdownMs: 3000,
    banner: 'Get ready…',
    clock: 0,
    tanks: spawn(),
    bullets: [],
    inputs: [{ mx: 0, my: 0, fire: false }, { mx: 0, my: 0, fire: false }],
    round: 1,
  }),
  applyMove: () => fail('Use the tank controls.'),
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} rounds`,
  realtime: {
    inputSchema: z.object({ mx: z.number().min(-1).max(1), my: z.number().min(-1).max(1), fire: z.boolean() }).strict(),
    applyInput(s, p, input) {
      s.inputs[p] = input as TankInput;
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      const dt = safeDt(dtMs);
      s.clock += dtMs;
      if (frozen(s, dtMs)) {
        if (s.countdownMs === 0 && s.tanks.some((t) => t.hp <= 0)) {
          s.tanks = spawn();
          s.bullets = [];
          s.round++;
        }
        return true;
      }
      s.tanks.forEach((t, i) => {
        const inp = s.inputs[i];
        const mag = Math.min(1, Math.hypot(inp.mx, inp.my));
        if (mag > 0.15) {
          const target = Math.atan2(inp.my, inp.mx);
          const diff = angleDiff(t.angle, target);
          t.angle += clamp(diff, -TANK.TURN * dt, TANK.TURN * dt);
          const forward = TANK.SPEED * mag * Math.max(0, Math.cos(diff));
          t.x += Math.cos(t.angle) * forward * dt;
          t.y += Math.sin(t.angle) * forward * dt;
        }
        t.x = clamp(t.x, TANK.R, TANK.SIZE - TANK.R);
        t.y = clamp(t.y, TANK.R, TANK.SIZE - TANK.R);
        for (const w of TANK_WALLS) pushCircleOutOfRect(t, TANK.R, w);
        t.cooldown = Math.max(0, t.cooldown - dt);
        if (inp.fire && t.cooldown === 0) {
          t.cooldown = TANK.COOLDOWN;
          s.bullets.push({
            x: t.x + Math.cos(t.angle) * (TANK.R + 1.2),
            y: t.y + Math.sin(t.angle) * (TANK.R + 1.2),
            vx: Math.cos(t.angle) * TANK.BULLET_SPEED,
            vy: Math.sin(t.angle) * TANK.BULLET_SPEED,
            owner: i as PlayerIndex,
            bounces: 0,
            life: TANK.BULLET_LIFE,
          });
        }
      });
      // Tanks can't overlap.
      const [a, b] = s.tanks;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < TANK.R * 2 && d > 0) {
        const push = (TANK.R * 2 - d) / 2;
        a.x += ((a.x - b.x) / d) * push;
        a.y += ((a.y - b.y) / d) * push;
        b.x -= ((a.x - b.x) / d) * push;
        b.y -= ((a.y - b.y) / d) * push;
      }
      // Bullets: move per axis so wall bounces reflect correctly.
      s.bullets = s.bullets.filter((bl) => {
        bl.life -= dt;
        if (bl.life <= 0) return false;
        bl.x += bl.vx * dt;
        let bounced = bl.x < 0 || bl.x > TANK.SIZE || TANK_WALLS.some((w) => pointInRect(bl.x, bl.y, w));
        if (bounced) {
          bl.x -= bl.vx * dt;
          bl.vx = -bl.vx;
        }
        bl.y += bl.vy * dt;
        const by = bl.y < 0 || bl.y > TANK.SIZE || TANK_WALLS.some((w) => pointInRect(bl.x, bl.y, w));
        if (by) {
          bl.y -= bl.vy * dt;
          bl.vy = -bl.vy;
          bounced = true;
        }
        if (bounced && ++bl.bounces > 1) return false;
        for (const [i, t] of s.tanks.entries()) {
          if (i === bl.owner && bl.bounces === 0) continue; // can't hit yourself until it ricochets
          if (Math.hypot(t.x - bl.x, t.y - bl.y) < TANK.R + 0.8) {
            t.hp--;
            return false;
          }
        }
        return true;
      });
      const dead = s.tanks.map((t) => t.hp <= 0);
      if (dead[0] || dead[1]) {
        if (dead[0] && dead[1]) {
          s.banner = 'Both tanks destroyed – replay';
          s.countdownMs = 1500;
        } else {
          const winner: PlayerIndex = dead[0] ? 1 : 0;
          awardPoint(s, winner, TANK.ROUNDS_TO_WIN, 'Tank destroyed!', 1500);
        }
      }
      return true;
    },
  },
};
