import type { AiDifficulty, BaseGameState, ChatMessage, GameOptions, GameType, MatchRecord, PlayerIndex, RoomStatus } from '../../../shared/types';

export interface PlayerRecord {
  id: string;
  index: PlayerIndex;
  name: string;
  tokenHash: string;
  connected: boolean;
  ready: boolean;
  joinedAt: Date;
  /** Live socket ids for this seat (not persisted). A player may have several tabs open. */
  socketIds: Set<string>;
}

export interface RoomRecord {
  id: string;
  code: string;
  gameType: GameType;
  options: GameOptions;
  status: RoomStatus;
  /** Authoritative state, including secrets. Never sent to clients directly. */
  game: BaseGameState | null;
  matchStartedAt: Date | null;
  matchNumber: number;
  version: number;
  players: [PlayerRecord | null, PlayerRecord | null];
  rematchRequestedBy: PlayerIndex | null;
  history: MatchRecord[];
  chat: ChatMessage[];
  /** Single-player rooms: the computer opponent in seat `seat`. */
  ai: { difficulty: AiDifficulty; seat: PlayerIndex } | null;
  /** Created by random matchmaking. */
  matchmade?: boolean;
  /** Transient: matchmade room whose first match hasn't started (Match Found screen). */
  matchPending?: boolean;
  /** Transient: both matched players are ready; the match starts at this time. */
  startsAt?: Date | null;
  /** Transient: matched players must ready up before this time. */
  readyBy?: Date | null;
  /** Transient (not persisted): the AI has an action queued. */
  aiThinking?: boolean;
  /** Transient AI scratch memory for the current match. */
  aiMemory?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}
