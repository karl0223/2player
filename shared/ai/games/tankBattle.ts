import { pointInRect, TANK, TANK_WALLS, type TankBattleState } from '../../game-rules';
import { byDifficulty } from '../difficulty';
import type { GameAI } from '../types';

const clearShot = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  for (let t = 0.05; t < 1; t += 0.05) {
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (TANK_WALLS.some((w) => pointInRect(x, y, w))) return false;
  }
  return true;
};
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export const tankBattleAI: GameAI<TankBattleState, never> = {
  delay: () => null,
  choose: () => null,
  control({ view, me, difficulty, random, memory }, dtMs) {
    if (view.finished) return null;
    const mem = memory as { last?: { x: number; y: number }; vel?: { x: number; y: number }; stuck?: number; side?: number; react?: number; out?: object };
    mem.react = (mem.react ?? 0) - dtMs;
    if (mem.react > 0 && mem.out) return mem.out;
    mem.react = byDifficulty(difficulty, 180, 90, 35);
    const t = view.tanks[me];
    const foe = view.tanks[me === 0 ? 1 : 0];
    // Estimate the enemy's velocity from what we've seen (for leading shots).
    if (mem.last) mem.vel = { x: (foe.x - mem.last.x) / 0.1, y: (foe.y - mem.last.y) / 0.1 };
    mem.last = { x: foe.x, y: foe.y };
    const lead = byDifficulty(difficulty, 0, 0.25, 0.55);
    const travel = Math.hypot(foe.x - t.x, foe.y - t.y) / TANK.BULLET_SPEED;
    const aimAt = { x: foe.x + (mem.vel?.x ?? 0) * travel * lead, y: foe.y + (mem.vel?.y ?? 0) * travel * lead };
    const aimAngle = Math.atan2(aimAt.y - t.y, aimAt.x - t.x);
    const los = clearShot(t, foe);
    let mx: number;
    let my: number;
    // Hard dodges incoming shells.
    const threat = difficulty !== 'easy' && view.bullets.find((b) => b.owner !== me && Math.hypot(b.x - t.x, b.y - t.y) < 22 && (b.vx * (t.x - b.x) + b.vy * (t.y - b.y)) > 0);
    if (threat && (difficulty === 'hard' || random() < 0.4)) {
      const perp = Math.atan2(threat.vy, threat.vx) + Math.PI / 2 * (mem.side ?? 1);
      mx = Math.cos(perp);
      my = Math.sin(perp);
    } else if (los && Math.hypot(foe.x - t.x, foe.y - t.y) < 60) {
      // In sight: turn to aim, creeping slowly.
      mx = Math.cos(aimAngle) * 0.3;
      my = Math.sin(aimAngle) * 0.3;
    } else {
      // Hunt: drive toward the enemy, sliding around walls when stuck.
      const prev = memory.myLast as { x: number; y: number } | undefined;
      const moved = prev ? Math.hypot(t.x - prev.x, t.y - prev.y) : 1;
      mem.stuck = moved < 0.2 ? (mem.stuck ?? 0) + 1 : 0;
      if ((mem.stuck ?? 0) > 6) mem.side = -(mem.side ?? 1);
      const ang = Math.atan2(foe.y - t.y, foe.x - t.x) + ((mem.stuck ?? 0) > 3 ? (Math.PI / 2) * (mem.side ?? 1) : 0);
      mx = Math.cos(ang);
      my = Math.sin(ang);
    }
    memory.myLast = { x: t.x, y: t.y };
    const aligned = Math.abs(angDiff(t.angle, aimAngle)) < byDifficulty(difficulty, 0.4, 0.18, 0.08);
    const fire = los && aligned && random() < byDifficulty(difficulty, 0.35, 0.8, 1);
    mem.out = { mx: Math.max(-1, Math.min(1, mx)), my: Math.max(-1, Math.min(1, my)), fire };
    return mem.out;
  },
};
