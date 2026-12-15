import { BS_SIZE, FLEET, randomFleet, shipCells, type BattleshipMove, type BattleshipView, type PlacedShip } from '../../game-rules';
import { turnDelay } from '../difficulty';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

const key = (r: number, c: number) => `${r},${c}`;

/**
 * Uses only what a human would know about the enemy board: its shot results and which
 * ships have been sunk. The human's ship positions are never in the AI's view.
 */
export const battleshipAI: GameAI<BattleshipView, BattleshipMove> = {
  delay(ctx) {
    const { view, me } = ctx;
    if (view.finished) return null;
    if (view.phase === 'placement') return view.boards[me].placed ? null : 900;
    return view.turn === me ? turnDelay(ctx.difficulty, ctx.random) : null;
  },
  choose({ view, me, difficulty, random }) {
    if (view.phase === 'placement') return view.boards[me].placed ? null : { type: 'place', ships: randomFleet(random) };
    const enemy = view.boards[me === 0 ? 1 : 0];
    const shot = new Map(enemy.shots.map((s) => [key(s.row, s.col), s]));
    const sunkCells = new Set(enemy.sunkShips.flatMap((s: PlacedShip) => shipCells(s).map((c) => key(c.row, c.col))));
    const open: { row: number; col: number }[] = [];
    for (let r = 0; r < BS_SIZE; r++) for (let c = 0; c < BS_SIZE; c++) if (!shot.has(key(r, c))) open.push({ row: r, col: c });
    if (!open.length) return null;
    // Hits that don't belong to a sunk ship are "live" targets.
    const liveHits = enemy.shots.filter((s) => s.hit && !sunkCells.has(key(s.row, s.col)));
    const remaining = FLEET.filter((f) => !enemy.sunkShips.some((s) => s.id === f.id)).map((f) => f.length);

    if (difficulty === 'easy') {
      if (liveHits.length && random() < 0.5) {
        const h = pickOne(random, liveHits);
        const around = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dr, dc]) => ({ row: h.row + dr, col: h.col + dc })).filter((p) => p.row >= 0 && p.col >= 0 && p.row < BS_SIZE && p.col < BS_SIZE && !shot.has(key(p.row, p.col)));
        if (around.length) return { type: 'fire', ...pickOne(random, around) };
      }
      return { type: 'fire', ...pickOne(random, open) };
    }

    // Probability density: count every placement of every remaining ship consistent with what we know.
    const density = new Map<string, number>();
    for (const len of remaining) {
      for (let r = 0; r < BS_SIZE; r++)
        for (let c = 0; c < BS_SIZE; c++)
          for (const o of ['h', 'v'] as const) {
            const cells = Array.from({ length: len }, (_, i) => ({ row: r + (o === 'v' ? i : 0), col: c + (o === 'h' ? i : 0) }));
            if (cells.some((p) => p.row >= BS_SIZE || p.col >= BS_SIZE)) continue;
            if (cells.some((p) => { const s = shot.get(key(p.row, p.col)); return (s && !s.hit) || sunkCells.has(key(p.row, p.col)); })) continue;
            const hitsCovered = cells.filter((p) => shot.get(key(p.row, p.col))?.hit).length;
            // Target mode: placements through live hits are far more likely.
            const weight = liveHits.length ? (hitsCovered ? 1 + hitsCovered * 20 : difficulty === 'hard' ? 0.05 : 0.3) : 1;
            for (const p of cells) if (!shot.has(key(p.row, p.col))) density.set(key(p.row, p.col), (density.get(key(p.row, p.col)) ?? 0) + weight);
          }
    }
    let candidates = open;
    // Medium uses a checkerboard parity while hunting, like a careful human.
    if (difficulty === 'medium' && !liveHits.length) {
      const parity = open.filter((p) => (p.row + p.col) % 2 === 0);
      if (parity.length) candidates = parity;
    }
    const target = argmax(random, candidates, (p) => (density.get(key(p.row, p.col)) ?? 0) + (difficulty === 'medium' ? random() * 2 : 0));
    return { type: 'fire', ...(target ?? pickOne(random, open)) };
  },
};
