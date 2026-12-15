import { PONG, type PongState } from '../../game-rules';
import type { PlayerIndex } from '../../types';
import { byDifficulty } from '../difficulty';
import type { AiContext, GameAI } from '../types';

/** Where will the ball cross height `y`? Simulates wall bounces. */
export function predictX(ball: { x: number; y: number; vx: number; vy: number }, y: number, width: number, r: number): number | null {
  if (ball.vy === 0) return null;
  const t = (y - ball.y) / ball.vy;
  if (t < 0) return null;
  let x = ball.x + ball.vx * t;
  const lo = r;
  const span = width - 2 * r;
  // Fold x into [lo, lo + span] as if reflecting off the walls.
  let u = (x - lo) % (2 * span);
  if (u < 0) u += 2 * span;
  x = lo + (u > span ? 2 * span - u : u);
  return x;
}

/** Shared paddle brain for Pong and Brick Breaker. Reacts at a difficulty-dependent rate. */
export function paddleTarget(ctx: AiContext<unknown>, dtMs: number, ball: { x: number; y: number; vx: number; vy: number } | null, paddleY: number, me: PlayerIndex, width: number, r: number, aimSide: number): number {
  const mem = ctx.memory as { target?: number; react?: number; err?: number };
  mem.react = (mem.react ?? 0) - dtMs;
  if (mem.react > 0 && mem.target !== undefined) return mem.target;
  mem.react = byDifficulty(ctx.difficulty, 260, 130, 45);
  const incoming = ball && (me === 0 ? ball.vy > 0 : ball.vy < 0);
  if (!ball || !incoming) {
    // Drift back to the middle (Easy just shadows the ball).
    mem.target = ctx.difficulty === 'easy' && ball ? ball.x : width / 2;
    return mem.target;
  }
  if (mem.err === undefined || ctx.random() < 0.08) mem.err = (ctx.random() - 0.5) * byDifficulty(ctx.difficulty, 22, 9, 2.5);
  const predicted = ctx.difficulty === 'easy' ? ball.x : predictX(ball, paddleY, width, r) ?? ball.x;
  // Hard deliberately hits with the paddle edge to angle the return away from the opponent.
  const aim = ctx.difficulty === 'hard' ? aimSide * 3.5 : 0;
  mem.target = predicted + mem.err - aim;
  return mem.target;
}

export const pongAI: GameAI<PongState, never> = {
  delay: () => null,
  choose: () => null,
  control(ctx, dtMs) {
    const { view, me } = ctx;
    if (view.finished) return null;
    const opp = me === 0 ? 1 : 0;
    const aimSide = view.paddles[opp] < PONG.W / 2 ? 1 : -1;
    return { x: paddleTarget(ctx as AiContext<unknown>, dtMs, view.ball, PONG.Y[me], me, PONG.W, PONG.BALL_R, aimSide) };
  },
};
