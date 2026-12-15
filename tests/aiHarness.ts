import { vi } from 'vitest';
import { getGameAI } from '../shared/ai';
import { getGameModule } from '../shared/game-rules';
import type { AiDifficulty, BaseGameState, GameOptions, GameType, PlayerIndex } from '../shared/types';

/** Deterministic PRNG for reproducible AI choices. */
export const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const stripRng = (v: unknown) => {
  if (v && typeof v === 'object' && 'rng' in v) {
    const { rng: _r, ...rest } = v as Record<string, unknown>;
    return rest;
  }
  return v;
};

export interface MatchResult {
  winner: PlayerIndex | null;
  finished: boolean;
  moves: number;
  scores: [number, number];
  illegal: string[];
  state: BaseGameState;
}

/**
 * Play AI vs AI through the real rules engine. Each AI only ever sees `view(state, seat)`.
 * Time is simulated so planned delays (race games) resolve instantly.
 */
export function playAiMatch(type: GameType, diffs: [AiDifficulty, AiDifficulty], seed: number, opts: { options?: GameOptions; maxSteps?: number; searchMs?: number } = {}): MatchResult {
  const mod = getGameModule(type);
  const ai = getGameAI(type);
  let clock = 1_700_000_000_000;
  const spy = vi.spyOn(Date, 'now').mockImplementation(() => clock);
  const rnd = seeded(seed * 7 + 3);
  const memories: Record<string, unknown>[] = [{}, {}];
  let state = mod.create(opts.options ?? {}, 0, seed) as BaseGameState;
  const illegal: string[] = [];
  let moves = 0;
  const ctx = (p: PlayerIndex) => ({
    view: stripRng(mod.view(state, p)),
    me: p,
    difficulty: diffs[p],
    random: rnd,
    memory: memories[p],
    deadline: performance.now() + (opts.searchMs ?? 25),
  });
  const observe = () => ([0, 1] as PlayerIndex[]).forEach((p) => ai.observe?.(ctx(p) as never));
  try {
    for (let step = 0; step < (opts.maxSteps ?? 4000) && !state.finished; step++) {
      if (ai.control && mod.realtime) {
        for (const p of [0, 1] as PlayerIndex[]) {
          const input = ai.control(ctx(p) as never, 33);
          if (input) {
            const parsed = mod.realtime.inputSchema.safeParse(input);
            if (!parsed.success) illegal.push(`bad input ${JSON.stringify(input)}`);
            else mod.realtime.applyInput(state, p, parsed.data);
          }
        }
        mod.realtime.tick(state, 33);
        clock += 33;
        continue;
      }
      observe();
      const delays = ([0, 1] as PlayerIndex[]).map((p) => ai.delay(ctx(p) as never));
      const candidates = ([0, 1] as PlayerIndex[]).filter((p) => delays[p] !== null).sort((a, b) => delays[a]! - delays[b]!);
      if (!candidates.length) break;
      const p = candidates[0];
      clock += Math.max(1, delays[p]!);
      if (mod.realtime) mod.realtime.tick(state, Math.max(1, delays[p]!)); // timers (2048 Duel)
      if (state.finished) break;
      const move = ai.choose(ctx(p) as never);
      if (move === null) continue;
      const parsed = mod.moveSchema.safeParse(move);
      const res = parsed.success ? mod.applyMove(state, p, parsed.data) : { ok: false as const, error: 'schema' };
      if (!res.ok) {
        illegal.push(`${type} P${p + 1} ${JSON.stringify(move).slice(0, 120)} → ${res.error}`);
        break;
      }
      state = res.state as BaseGameState;
      moves++;
    }
  } finally {
    spy.mockRestore();
  }
  return { winner: state.winner, finished: state.finished, moves, scores: state.scores, illegal, state };
}
