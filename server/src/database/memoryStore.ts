import type { MatchRecord } from '../../../shared/types';
import type { RoomRecord } from '../rooms/types';
import { snapshotRoom, type RoomStore } from './store';

/** In-memory store used for local development without PostgreSQL and in tests. */
export class MemoryStore implements RoomStore {
  readonly kind = 'memory' as const;
  readonly rooms = new Map<string, RoomRecord>();
  readonly matches: { roomId: string; match: MatchRecord; winnerPlayerId: string | null }[] = [];

  async loadActiveRooms(now: Date) {
    return [...this.rooms.values()]
      .filter((r) => r.status !== 'closed' && r.expiresAt > now)
      .map((r) => {
        const copy = snapshotRoom(r);
        copy.players.forEach((p) => p && (p.connected = false));
        return copy;
      });
  }
  async saveRoom(room: RoomRecord) {
    this.rooms.set(room.id, snapshotRoom(room));
  }
  async recordMatch(room: RoomRecord, match: MatchRecord, _startedAt: Date, winnerPlayerId: string | null) {
    this.matches.push({ roomId: room.id, match: { ...match }, winnerPlayerId });
  }
  async deleteRoom(roomId: string) {
    this.rooms.delete(roomId);
  }
  async deleteExpired(now: Date) {
    let n = 0;
    for (const [id, r] of this.rooms) {
      if (r.expiresAt <= now || r.status === 'closed') {
        this.rooms.delete(id);
        n++;
      }
    }
    return n;
  }
  async close() {}
}
