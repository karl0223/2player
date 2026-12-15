import { CC_HOLES, ccDestinations, ccTarget, type ChineseCheckersMove, type ChineseCheckersState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { myTurnDelay } from '../common';
import { argmax, pickOne } from '../random';
import type { GameAI } from '../types';

const HOLE = new Map(CC_HOLES.map((h) => [h.key, h]));
const progress = (key: string, p: PlayerIndex) => (p === 0 ? -HOLE.get(key)!.z : HOLE.get(key)!.z);
/** Distance to the far tip of the target triangle (smaller is better). */
const apexDist = (key: string, p: PlayerIndex) => {
  const h = HOLE.get(key)!;
  const apex = p === 0 ? { x: 4, y: 4, z: -8 } : { x: -4, y: -4, z: 8 };
  return (Math.abs(h.x - apex.x) + Math.abs(h.y - apex.y) + Math.abs(h.z - apex.z)) / 2;
};

function allMoves(s: ChineseCheckersState, p: PlayerIndex): ChineseCheckersMove[] {
  const out: ChineseCheckersMove[] = [];
  for (const [key, owner] of Object.entries(s.pegs)) {
    if (owner !== p) continue;
    for (const to of ccDestinations(s.pegs, key).keys()) out.push({ from: key, to });
  }
  return out;
}

export const chineseCheckersAI: GameAI<ChineseCheckersState, ChineseCheckersMove> = {
  delay: myTurnDelay,
  choose({ view, me, difficulty, random }) {
    const moves = allMoves(view, me);
    if (!moves.length) return null;
    const target = new Set(ccTarget(me));
    const gain = (m: ChineseCheckersMove) => {
      let v = (apexDist(m.from, me) - apexDist(m.to, me)) * 10;
      if (target.has(m.from) && !target.has(m.to)) v -= 60;
      if (!target.has(m.from) && target.has(m.to)) v += 15;
      v += (8 - progress(m.from, me)) * 0.8;
      return v;
    };
    if (difficulty === 'easy') {
      const forward = moves.filter((m) => gain(m) > 0);
      return pickOne(random, forward.length && random() < 0.75 ? forward : moves);
    }
    if (difficulty === 'medium') return argmax(random, moves, (m) => gain(m) + random() * 6);
    return argmax(random, moves, (m) => {
      const pegs = { ...view.pegs };
      delete pegs[m.from];
      pegs[m.to] = me;
      let follow = 0;
      for (const [key, owner] of Object.entries(pegs)) {
        if (owner !== me) continue;
        for (const to of ccDestinations(pegs, key).keys()) follow = Math.max(follow, (apexDist(key, me) - apexDist(to, me)) * 10);
      }
      return gain(m) + follow * 0.45;
    });
  },
};
