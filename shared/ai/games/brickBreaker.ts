import { BRICK, type BrickBreakerState } from '../../game-rules';
import type { AiContext, GameAI } from '../types';
import { paddleTarget } from './pong';

export const brickBreakerAI: GameAI<BrickBreakerState, never> = {
  delay: () => null,
  choose: () => null,
  control(ctx, dtMs) {
    const { view, me } = ctx;
    if (view.finished) return null;
    const y = BRICK.Y[me];
    // Defend against whichever ball will reach our end first.
    const incoming = view.balls
      .filter((b) => b.attachedMs <= 0 && (me === 0 ? b.vy > 0 : b.vy < 0))
      .sort((a, b) => Math.abs((y - a.y) / a.vy) - Math.abs((y - b.y) / b.vy))[0];
    return { x: paddleTarget(ctx as AiContext<unknown>, dtMs, incoming ?? null, y, me, BRICK.W, BRICK.BALL_R, 0) };
  },
};
