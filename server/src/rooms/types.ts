import type { BaseGameState, ChatMessage, GameOptions, GameType, MatchRecord, PlayerIndex, RoomStatus } from '../../../shared/types';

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
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}
