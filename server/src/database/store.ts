import type { MatchRecord } from '../../../shared/types';
import type { RoomRecord } from '../rooms/types';

/** Persistence port. The RoomManager keeps rooms in memory and writes through to a store. */
export interface RoomStore {
  readonly kind: 'memory' | 'postgres';
  loadActiveRooms(now: Date): Promise<RoomRecord[]>;
  saveRoom(room: RoomRecord): Promise<void>;
  recordMatch(room: RoomRecord, match: MatchRecord, startedAt: Date, winnerPlayerId: string | null): Promise<void>;
  deleteRoom(roomId: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
  close(): Promise<void>;
}

/** Deep-ish copy used by the memory store so callers can't mutate persisted data. */
export function snapshotRoom(room: RoomRecord): RoomRecord {
  return {
    ...room,
    options: { ...room.options },
    game: room.game ? structuredClone(room.game) : null,
    players: room.players.map((p) => (p ? { ...p, socketIds: new Set<string>() } : null)) as RoomRecord['players'],
    history: room.history.map((h) => ({ ...h })),
    chat: room.chat.map((m) => ({ ...m })),
    ai: room.ai ? { ...room.ai } : null,
    matchmade: room.matchmade,
    matchPending: room.matchPending,
    startsAt: room.startsAt ?? null,
    readyBy: room.readyBy ?? null,
    aiThinking: false,
    aiMemory: undefined,
  };
}
