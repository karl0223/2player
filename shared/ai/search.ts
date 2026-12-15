import { getGameModule } from '../game-rules';
import type { BaseGameState, GameType, PlayerIndex } from '../types';

export class SearchTimeout extends Error {}

export interface SearchSpec<S extends BaseGameState, M> {
  gameType: GameType;
  moves: (s: S) => M[];
  /** Heuristic from `me`'s perspective (higher is better). */
  evaluate: (s: S, me: PlayerIndex) => number;
  /** Optional move ordering (best first) to improve pruning. */
  order?: (s: S, moves: M[]) => M[];
}

/**
 * Minimax with alpha-beta pruning and iterative deepening over the real rules engine.
 * Handles games where a player may move several times in a row (extra turns): the
 * maximising side is whoever `state.turn` says, not strict alternation.
 */
export function alphaBeta<S extends BaseGameState, M>(spec: SearchSpec<S, M>, root: S, me: PlayerIndex, maxDepth: number, deadline: number): M | null {
  const mod = getGameModule(spec.gameType);
  const apply = (s: S, m: M) => {
    const r = mod.applyMove(s, s.turn as PlayerIndex, m);
    return r.ok ? (r.state as S) : null;
  };
  const WIN = 1e6;
  let nodes = 0;
  const search = (s: S, depth: number, alpha: number, beta: number): number => {
    if (++nodes % 256 === 0 && performance.now() > deadline) throw new SearchTimeout();
    if (s.finished) return s.winner === null ? 0 : s.winner === me ? WIN + depth : -WIN - depth;
    if (depth === 0 || s.turn === null) return spec.evaluate(s, me);
    let moves = spec.moves(s);
    if (!moves.length) return spec.evaluate(s, me);
    if (spec.order) moves = spec.order(s, moves);
    const maximizing = s.turn === me;
    let best = maximizing ? -Infinity : Infinity;
    for (const m of moves) {
      const next = apply(s, m);
      if (!next) continue;
      const v = search(next, depth - 1, alpha, beta);
      if (maximizing) {
        best = Math.max(best, v);
        alpha = Math.max(alpha, v);
      } else {
        best = Math.min(best, v);
        beta = Math.min(beta, v);
      }
      if (beta <= alpha) break;
    }
    return best === Infinity || best === -Infinity ? spec.evaluate(s, me) : best;
  };

  let rootMoves = spec.moves(root);
  if (!rootMoves.length) return null;
  if (spec.order) rootMoves = spec.order(root, rootMoves);
  let bestMove: M = rootMoves[0];
  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      let bestVal = -Infinity;
      let bestHere: M | null = null;
      for (const m of rootMoves) {
        const next = apply(root, m);
        if (!next) continue;
        const v = search(next, depth - 1, -Infinity, Infinity);
        if (v > bestVal) {
          bestVal = v;
          bestHere = m;
        }
      }
      if (bestHere !== null) {
        bestMove = bestHere;
        // Search the best move first next iteration.
        rootMoves = [bestHere, ...rootMoves.filter((m) => m !== bestHere)];
      }
      if (bestVal >= 1e6) break; // forced win found
    } catch (e) {
      if (e instanceof SearchTimeout) break;
      throw e;
    }
  }
  return bestMove;
}

/** True if `move` is legal in `state` for `player` according to the real rules engine. */
export function isLegal(gameType: GameType, state: BaseGameState, player: PlayerIndex, move: unknown): boolean {
  const mod = getGameModule(gameType);
  const parsed = mod.moveSchema.safeParse(move);
  return parsed.success && mod.applyMove(state, player, parsed.data).ok;
}
