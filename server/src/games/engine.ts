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
  return getGameModule(gameType).create(options, starter);
}

export function viewGame(gameType: GameType, state: BaseGameState, viewer: PlayerIndex | null): unknown {
  return getGameModule(gameType).view(state, viewer);
}

export function summarizeGame(gameType: GameType, state: BaseGameState): string {
  return getGameModule(gameType).summary(state);
}
