import type { MemoryMove, MemoryView } from '../../game-rules';
import { byDifficulty, turnDelay } from '../difficulty';
import { pickOne } from '../random';
import type { AiContext, GameAI } from '../types';

/** What the AI has seen: card index → symbol. Easy/Medium forget some of it. */
function seen(ctx: AiContext<MemoryView>): Record<number, string> {
  return ((ctx.memory.seen as Record<number, string>) ??= {});
}

export const memoryMatchAI: GameAI<MemoryView, MemoryMove> = {
  observe(ctx) {
    const mem = seen(ctx);
    const keep = byDifficulty(ctx.difficulty, 0.4, 0.75, 1);
    ctx.view.cards.forEach((sym, i) => {
      if (sym === null || ctx.view.matchedBy[i] !== null) return;
      if (mem[i] === undefined && ctx.random() < keep) mem[i] = sym; // only cards actually shown face up
    });
    ctx.view.matchedBy.forEach((m, i) => m !== null && delete mem[i]);
  },
  delay(ctx) {
    if (ctx.view.finished || ctx.view.turn !== ctx.me) return null;
    return turnDelay(ctx.difficulty, ctx.random) + 200;
  },
  choose(ctx) {
    const { view, random } = ctx;
    const mem = seen(ctx);
    const hidden = view.cards.map((_, i) => i).filter((i) => view.matchedBy[i] === null && !view.faceUp.includes(i));
    if (!hidden.length) return null;
    const unknown = hidden.filter((i) => mem[i] === undefined);
    if (view.faceUp.length === 1) {
      const first = view.faceUp[0];
      const sym = view.cards[first];
      const match = hidden.find((i) => i !== first && mem[i] === sym);
      if (match !== undefined) return { card: match };
      const pool = unknown.filter((i) => i !== first);
      return { card: pickOne(random, pool.length ? pool : hidden.filter((i) => i !== first)) };
    }
    // First flip: a remembered pair if we know one, otherwise explore.
    const bySym = new Map<string, number[]>();
    for (const i of hidden) if (mem[i] !== undefined) bySym.set(mem[i], [...(bySym.get(mem[i]) ?? []), i]);
    const pair = [...bySym.values()].find((v) => v.length >= 2);
    if (pair) return { card: pair[0] };
    return { card: pickOne(random, unknown.length ? unknown : hidden) };
  },
};
