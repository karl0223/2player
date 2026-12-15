import type { AiDifficulty, BaseGameState, PlayerIndex } from '../types';

/**
 * Context handed to every AI decision. The AI only ever receives `view` – the exact
 * per-player projection a human in the same seat would get – so it cannot read hidden
 * information (opponent ships, hands, codes, sealed picks, the PRNG state…).
 */
export interface AiContext<V> {
  view: V;
  me: PlayerIndex;
  difficulty: AiDifficulty;
  /** Random source for the AI's own choices (never the game's PRNG). */
  random: () => number;
  /** Per-match scratch memory (e.g. cards seen in Memory Match). */
  memory: Record<string, unknown>;
  /** Hard deadline (performance.now() ms) for search-based AIs. */
  deadline: number;
}

export interface GameAI<V = BaseGameState, M = unknown> {
  /**
   * How long to "think" before acting, or null if the AI has nothing to do right now.
   * Turn-based games: short. Race games (Make 24, Sudoku…): the time it takes to solve.
   */
  delay(ctx: AiContext<V>): number | null;
  /** The move to submit (must be legal), or null to do nothing. */
  choose(ctx: AiContext<V>): M | null;
  /** Called with every new view, even when it's not the AI's turn (to remember revealed info). */
  observe?(ctx: AiContext<V>): void;
  /** Real-time games: continuous controls for this frame. */
  control?(ctx: AiContext<V>, dtMs: number): unknown;
  /** Optional chat line after a state change (e.g. answering a Truth or Dare prompt). */
  comment?(ctx: AiContext<V>, previous: V | null): string | null;
  /** Whether difficulty meaningfully changes this AI (false for pure-luck games). */
  difficultyMatters?: boolean;
}

export type { AiDifficulty, PlayerIndex };
