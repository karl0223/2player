import type { BaseGameState } from '../types';
import { turnDelay } from './difficulty';
import type { AiContext } from './types';

/** Standard delay for turn-based games: act only on our own turn. */
export function myTurnDelay<V extends BaseGameState>(ctx: AiContext<V>): number | null {
  if (ctx.view.finished || ctx.view.turn !== ctx.me) return null;
  return turnDelay(ctx.difficulty, ctx.random);
}

export const deadlineIn = (ms: number) => performance.now() + ms;

/**
 * Race games: plan *when* the AI will act once and keep that time, so the human acting
 * (which triggers re-planning) never speeds the AI up or holds it back.
 */
export function plannedDelay(memory: Record<string, unknown>, key: string, make: () => number): number {
  const now = Date.now();
  let at = memory[key] as number | undefined;
  if (at === undefined) {
    at = now + make();
    memory[key] = at;
  }
  return Math.max(0, at - now);
}

/** True (and clears the plan) when the planned time has arrived. */
export function planDue(memory: Record<string, unknown>, key: string): boolean {
  const at = memory[key] as number | undefined;
  if (at === undefined || Date.now() < at - 30) return false;
  delete memory[key];
  return true;
}
