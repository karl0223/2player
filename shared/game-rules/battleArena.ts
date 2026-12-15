import { z } from 'zod';
import type { PlayerIndex } from '../types';
import { baseState, fail, other, rand, type GameModule } from './common';
import { awardPoint, clamp, frozen, safeDt, type ArcadeState } from './arcadeCommon';

export const ARENA = {
  CX: 50, CY: 50, RING: 44, R: 4, SPEED: 32, HP: 100,
  ATTACK_RANGE: 11, ATTACK_ARC: (70 * Math.PI) / 180, DAMAGE: 12, KNOCKBACK: 58, ATTACK_CD: 0.45, SWING_MS: 160,
  DASH_SPEED: 95, DASH_MS: 180, DASH_CD: 1.4, HEART_EVERY: 9, HEART_HEAL: 20, KOS_TO_WIN: 3,
};

export interface Fighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  attackCd: number;
  dashCd: number;
  dashMs: number;
  swingMs: number;
  hitMs: number;
}

export interface ArenaInput {
  mx: number;
  my: number;
  attack: boolean;
  dash: boolean;
}

export interface BattleArenaState extends ArcadeState {
  fighters: [Fighter, Fighter];
  inputs: [ArenaInput, ArenaInput];
  /** Edge-triggered presses waiting to be consumed by the next tick. */
  pressed: [{ attack: boolean; dash: boolean }, { attack: boolean; dash: boolean }];
  heart: { x: number; y: number } | null;
  heartTimer: number;
  round: number;
}

const fighter = (x: number, facing: number): Fighter => ({ x, y: ARENA.CY, vx: 0, vy: 0, facing, hp: ARENA.HP, attackCd: 0, dashCd: 0, dashMs: 0, swingMs: 0, hitMs: 0 });
const spawn = (): [Fighter, Fighter] => [fighter(30, 0), fighter(70, Math.PI)];

export const battleArena: GameModule<BattleArenaState, BattleArenaState, never> = {
  type: 'battle-arena',
  moveSchema: z.never(),
  create: (_o, starter, seed) => ({
    ...baseState(starter, null),
    rng: seed ?? 1,
    countdownMs: 3000,
    banner: 'Get ready…',
    clock: 0,
    fighters: spawn(),
    inputs: [{ mx: 0, my: 0, attack: false, dash: false }, { mx: 0, my: 0, attack: false, dash: false }],
    pressed: [{ attack: false, dash: false }, { attack: false, dash: false }],
    heart: null,
    heartTimer: ARENA.HEART_EVERY,
    round: 1,
  }),
  applyMove: () => fail('Use the arena controls.'),
  view: (s) => s,
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} KOs`,
  realtime: {
    inputSchema: z.object({ mx: z.number().min(-1).max(1), my: z.number().min(-1).max(1), attack: z.boolean(), dash: z.boolean() }).strict(),
    applyInput(s, p, input) {
      const inp = input as ArenaInput;
      s.inputs[p] = inp;
      if (inp.attack) s.pressed[p].attack = true;
      if (inp.dash) s.pressed[p].dash = true;
    },
    tick(s, dtMs) {
      if (s.finished) return false;
      const dt = safeDt(dtMs);
      s.clock += dtMs;
      if (frozen(s, dtMs)) {
        if (s.countdownMs === 0 && s.fighters.some((f) => f.hp <= 0 || Math.hypot(f.x - ARENA.CX, f.y - ARENA.CY) > ARENA.RING + 2)) {
          s.fighters = spawn();
          s.heart = null;
          s.heartTimer = ARENA.HEART_EVERY;
          s.round++;
        }
        s.pressed = [{ attack: false, dash: false }, { attack: false, dash: false }];
        return true;
      }
      s.fighters.forEach((f, i) => {
        const inp = s.inputs[i];
        const press = s.pressed[i];
        const mag = Math.min(1, Math.hypot(inp.mx, inp.my));
        if (mag > 0.15) f.facing = Math.atan2(inp.my, inp.mx);
        f.attackCd = Math.max(0, f.attackCd - dt);
        f.dashCd = Math.max(0, f.dashCd - dt);
        f.swingMs = Math.max(0, f.swingMs - dtMs);
        f.hitMs = Math.max(0, f.hitMs - dtMs);
        if (press.dash && f.dashCd === 0) {
          f.dashCd = ARENA.DASH_CD;
          f.dashMs = ARENA.DASH_MS;
        }
        let tvx = mag > 0.15 ? (inp.mx / Math.max(1, Math.hypot(inp.mx, inp.my))) * ARENA.SPEED : 0;
        let tvy = mag > 0.15 ? (inp.my / Math.max(1, Math.hypot(inp.mx, inp.my))) * ARENA.SPEED : 0;
        if (f.dashMs > 0) {
          f.dashMs = Math.max(0, f.dashMs - dtMs);
          tvx = Math.cos(f.facing) * ARENA.DASH_SPEED;
          tvy = Math.sin(f.facing) * ARENA.DASH_SPEED;
        }
        // Blend toward desired velocity (knockback decays naturally).
        const k = Math.min(1, dt * (f.dashMs > 0 ? 20 : 7));
        f.vx += (tvx - f.vx) * k;
        f.vy += (tvy - f.vy) * k;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (press.attack && f.attackCd === 0) {
          f.attackCd = ARENA.ATTACK_CD;
          f.swingMs = ARENA.SWING_MS;
          const o = s.fighters[other(i as PlayerIndex)];
          const dx = o.x - f.x;
          const dy = o.y - f.y;
          const dist = Math.hypot(dx, dy);
          const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - f.facing), Math.cos(Math.atan2(dy, dx) - f.facing)));
          if (dist <= ARENA.ATTACK_RANGE && diff <= ARENA.ATTACK_ARC) {
            o.hp = Math.max(0, o.hp - ARENA.DAMAGE);
            o.hitMs = 200;
            const nx = dist ? dx / dist : Math.cos(f.facing);
            const ny = dist ? dy / dist : Math.sin(f.facing);
            o.vx += nx * ARENA.KNOCKBACK;
            o.vy += ny * ARENA.KNOCKBACK;
          }
        }
      });
      s.pressed = [{ attack: false, dash: false }, { attack: false, dash: false }];
      // Body collision
      const [a, b] = s.fighters;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < ARENA.R * 2 && d > 0) {
        const push = (ARENA.R * 2 - d) / 2;
        const nx = (a.x - b.x) / d;
        const ny = (a.y - b.y) / d;
        a.x += nx * push;
        a.y += ny * push;
        b.x -= nx * push;
        b.y -= ny * push;
      }
      // Healing hearts
      s.heartTimer -= dt;
      if (!s.heart && s.heartTimer <= 0) {
        const ang = rand(s) * Math.PI * 2;
        const r = rand(s) * 28;
        s.heart = { x: ARENA.CX + Math.cos(ang) * r, y: ARENA.CY + Math.sin(ang) * r };
      }
      if (s.heart) {
        for (const f of s.fighters) {
          if (Math.hypot(f.x - s.heart.x, f.y - s.heart.y) < ARENA.R + 2.5) {
            f.hp = clamp(f.hp + ARENA.HEART_HEAL, 0, ARENA.HP);
            s.heart = null;
            s.heartTimer = ARENA.HEART_EVERY;
            break;
          }
        }
      }
      // Knock-outs: health gone or out of the ring.
      const out = s.fighters.map((f) => f.hp <= 0 || Math.hypot(f.x - ARENA.CX, f.y - ARENA.CY) > ARENA.RING + 2);
      if (out[0] || out[1]) {
        if (out[0] && out[1]) {
          s.banner = 'Double KO – replay';
          s.countdownMs = 1500;
        } else {
          const winner: PlayerIndex = out[0] ? 1 : 0;
          const ringOut = Math.hypot(s.fighters[other(winner)].x - ARENA.CX, s.fighters[other(winner)].y - ARENA.CY) > ARENA.RING + 2;
          awardPoint(s, winner, ARENA.KOS_TO_WIN, ringOut ? 'RING OUT!' : 'K.O.!', 1600);
        }
      }
      return true;
    },
  },
};
