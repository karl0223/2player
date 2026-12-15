import crypto from 'node:crypto';
import { getGameModule } from '../../../shared/game-rules';
import type { BaseGameState, GameOptions, GameType, PlayerIndex, RoomErrorCode } from '../../../shared/types';

export type EngineResult = { ok: true; state: BaseGameState } | { ok: false; code: RoomErrorCode; message: string };

/** Server-side validation pipeline: schema → turn ownership → game rules. */
export function applyValidatedMove(gameType: GameType, state: BaseGameState, player: PlayerIndex, rawMove: unknown): EngineResult {
  const mod = getGameModule(gameType);
  const parsed = mod.moveSchema.safeParse(rawMove);
  if (!parsed.success) return { ok: false, code: 'INVALID_INPUT', message: 'That move is not valid for this game.' };
  if (state.finished) return { ok: false, code: 'GAME_NOT_ACTIVE', message: 'The match is already over.' };
  if (state.turn !== null && state.turn !== player) return { ok: false, code: 'NOT_YOUR_TURN', message: 'It is not your turn.' };
  const result = mod.applyMove(state, player, parsed.data);
  if (!result.ok) return { ok: false, code: 'INVALID_MOVE', message: result.error };
  return { ok: true, state: result.state };
}

export function createGame(gameType: GameType, options: GameOptions, starter: PlayerIndex): BaseGameState {
  // Cryptographically random seed for dice, shuffles and generated boards.
  return getGameModule(gameType).create(options, starter, crypto.randomInt(1, 2 ** 31 - 1));
}

export function viewGame(gameType: GameType, state: BaseGameState, viewer: PlayerIndex | null): unknown {
  const view = getGameModule(gameType).view(state, viewer) as Record<string, unknown>;
  // Never expose the PRNG state: it would let a client predict upcoming cards and dice.
  if (view && typeof view === 'object' && 'rng' in view) {
    const { rng: _rng, ...rest } = view;
    return rest;
  }
  return view;
}

export function isRealtime(gameType: GameType) {
  return !!getGameModule(gameType).realtime;
}

/** Validate and store continuous controls for a real-time game. Returns false if rejected. */
export function applyRealtimeInput(gameType: GameType, state: BaseGameState, player: PlayerIndex, raw: unknown): boolean {
  const rt = getGameModule(gameType).realtime;
  if (!rt || state.finished) return false;
  const parsed = rt.inputSchema.safeParse(raw);
  if (!parsed.success) return false;
  rt.applyInput(state, player, parsed.data);
  return true;
}

export function tickGame(gameType: GameType, state: BaseGameState, dtMs: number): boolean {
  const rt = getGameModule(gameType).realtime;
  return rt ? rt.tick(state, dtMs) : false;
}

export function summarizeGame(gameType: GameType, state: BaseGameState): string {
  return getGameModule(gameType).summary(state);
}
