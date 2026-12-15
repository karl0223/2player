import { HOCKEY, type AirHockeyState } from '../../game-rules';
import { byDifficulty } from '../difficulty';
import type { GameAI } from '../types';

export const airHockeyAI: GameAI<AirHockeyState, never> = {
  delay: () => null,
  choose: () => null,
  control({ view, me, difficulty, random, memory }, dtMs) {
    if (view.finished) return null;
    const mem = memory as { react?: number; target?: { x: number; y: number }; err?: number };
    mem.react = (mem.react ?? 0) - dtMs;
    if (mem.react > 0 && mem.target) return mem.target;
    mem.react = byDifficulty(difficulty, 220, 110, 40);
    const R = HOCKEY.MALLET_R + HOCKEY.PUCK_R;
    const ownGoalY = me === 0 ? HOCKEY.H : 0;
    const attackGoal = { x: HOCKEY.W / 2, y: me === 0 ? 0 : HOCKEY.H };
    const inMyHalf = me === 0 ? view.puck.y > HOCKEY.H / 2 : view.puck.y < HOCKEY.H / 2;
    // Hard leads the puck slightly.
    const lead = byDifficulty(difficulty, 0, 0.08, 0.16);
    const puck = { x: view.puck.x + view.puck.vx * lead, y: view.puck.y + view.puck.vy * lead };
    const m = view.mallets[me];
    const slow = Math.hypot(view.puck.vx, view.puck.vy) < byDifficulty(difficulty, 25, 55, 90);
    if (inMyHalf && (slow || difficulty === 'hard')) {
      // Strike: line up behind the puck relative to the target goal, then drive through it.
      if (mem.err === undefined || random() < 0.1) mem.err = (random() - 0.5) * byDifficulty(difficulty, 18, 8, 2);
      const dx = attackGoal.x + mem.err - puck.x;
      const dy = attackGoal.y - puck.y;
      const d = Math.hypot(dx, dy) || 1;
      const behind = { x: puck.x - (dx / d) * (R + 2), y: puck.y - (dy / d) * (R + 2) };
      const lined = Math.hypot(m.x - behind.x, m.y - behind.y) < 4;
      mem.target = lined ? { x: puck.x + (dx / d) * 8, y: puck.y + (dy / d) * 8 } : behind;
    } else {
      // Defend: sit between the puck and our goal.
      const guardY = ownGoalY + (me === 0 ? -12 : 12);
      const t = byDifficulty(difficulty, 0.35, 0.6, 0.8);
      mem.target = { x: HOCKEY.W / 2 + (puck.x - HOCKEY.W / 2) * t, y: guardY };
    }
    return mem.target;
  },
};
