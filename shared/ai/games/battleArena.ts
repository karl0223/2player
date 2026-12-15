import { ARENA, type BattleArenaState } from '../../game-rules';
import { byDifficulty } from '../difficulty';
import type { GameAI } from '../types';

export const battleArenaAI: GameAI<BattleArenaState, never> = {
  delay: () => null,
  choose: () => null,
  control({ view, me, difficulty, random, memory }, dtMs) {
    if (view.finished) return null;
    const mem = memory as { react?: number; out?: object };
    mem.react = (mem.react ?? 0) - dtMs;
    if (mem.react > 0 && mem.out) return { ...mem.out, attack: false, dash: false };
    mem.react = byDifficulty(difficulty, 200, 100, 40);
    const f = view.fighters[me];
    const foe = view.fighters[me === 0 ? 1 : 0];
    const dx = foe.x - f.x;
    const dy = foe.y - f.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fromCentre = Math.hypot(f.x - ARENA.CX, f.y - ARENA.CY);
    let mx = dx / dist;
    let my = dy / dist;
    // Stay away from the ring edge (Easy is careless about it).
    const edgeMargin = byDifficulty(difficulty, 4, 9, 12);
    if (fromCentre > ARENA.RING - edgeMargin) {
      mx = (ARENA.CX - f.x) / fromCentre;
      my = (ARENA.CY - f.y) / fromCentre;
    } else if (difficulty === 'hard' && f.hp < 30 && foe.hp > f.hp + 20 && dist < 14) {
      // Low health: back off and look for a heart.
      mx = -dx / dist;
      my = -dy / dist;
      if (view.heart) {
        const hd = Math.hypot(view.heart.x - f.x, view.heart.y - f.y) || 1;
        mx = (view.heart.x - f.x) / hd;
        my = (view.heart.y - f.y) / hd;
      }
    } else if (difficulty !== 'easy' && view.heart && f.hp < 70) {
      const hd = Math.hypot(view.heart.x - f.x, view.heart.y - f.y) || 1;
      if (hd < dist) {
        mx = (view.heart.x - f.x) / hd;
        my = (view.heart.y - f.y) / hd;
      }
    }
    const speed = byDifficulty(difficulty, 0.7, 0.9, 1);
    const inRange = dist < ARENA.ATTACK_RANGE * 0.9;
    const attack = inRange && random() < byDifficulty(difficulty, 0.35, 0.75, 1);
    // Dash to close the gap or to shove an opponent near the edge.
    const foeNearEdge = Math.hypot(foe.x - ARENA.CX, foe.y - ARENA.CY) > ARENA.RING - 10;
    const dash = f.dashCd === 0 && difficulty !== 'easy' && ((dist > 14 && dist < 30 && random() < 0.3) || (difficulty === 'hard' && foeNearEdge && dist < 12));
    mem.out = { mx: mx * speed, my: my * speed, attack: false, dash: false };
    return { mx: mx * speed, my: my * speed, attack, dash };
  },
};
