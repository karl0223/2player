import { PrismaClient, Prisma, type RoomStatus as DbRoomStatus } from '@prisma/client';
import type { BaseGameState, ChatMessage, GameOptions, GameType, MatchRecord, PlayerIndex, RoomStatus, Scores } from '../../../shared/types';
import type { PlayerRecord, RoomRecord } from '../rooms/types';
import type { RoomStore } from './store';
import { logger } from '../utils/logger';

const toDbStatus = (s: RoomStatus) => s.toUpperCase() as DbRoomStatus;
const fromDbStatus = (s: DbRoomStatus) => s.toLowerCase() as RoomStatus;

/** Stored in Room.currentGameState (JSON). Chat lives here too, so no extra table is needed. */
interface PersistedGame {
  state: BaseGameState | null;
  startedAt: string | null;
  chat?: ChatMessage[];
  ai?: RoomRecord['ai'];
  matchmade?: boolean;
}

/** PostgreSQL persistence through Prisma. */
export class PrismaStore implements RoomStore {
  readonly kind = 'postgres' as const;
  constructor(private readonly prisma: PrismaClient = new PrismaClient()) {}

  async connect() {
    await this.prisma.$connect();
  }

  async loadActiveRooms(now: Date): Promise<RoomRecord[]> {
    const rows = await this.prisma.room.findMany({
      where: { status: { not: 'CLOSED' }, expiresAt: { gt: now } },
      include: { players: true, matches: { orderBy: { finishedAt: 'desc' }, take: 50 } },
    });
    return rows.map((row) => {
      const players: RoomRecord['players'] = [null, null];
      for (const p of row.players) {
        const index = (p.playerNumber - 1) as PlayerIndex;
        const rec: PlayerRecord = {
          id: p.id,
          index,
          name: p.displayName,
          tokenHash: p.sessionTokenHash,
          connected: false, // nobody is connected right after a restart
          ready: p.ready,
          joinedAt: p.joinedAt,
          socketIds: new Set(),
        };
        players[index] = rec;
      }
      const persisted = row.currentGameState as unknown as PersistedGame | null;
      const history: MatchRecord[] = row.matches
        .map((m) => {
          const score = m.finalScore as unknown as { scores: Scores; winnerName: string | null; mode?: MatchRecord['mode']; difficulty?: MatchRecord['difficulty']; durationMs?: number };
          return {
            matchNumber: m.matchNumber,
            gameType: m.gameType as GameType,
            winner: m.winnerNumber === null ? null : ((m.winnerNumber - 1) as PlayerIndex),
            winnerName: score?.winnerName ?? null,
            draw: m.winnerNumber === null,
            scores: score?.scores ?? [0, 0],
            summary: m.summary,
            finishedAt: m.finishedAt.toISOString(),
            mode: score?.mode,
            difficulty: score?.difficulty,
            durationMs: score?.durationMs,
          };
        })
        .reverse();
      return {
        id: row.id,
        code: row.roomCode,
        gameType: row.gameType as GameType,
        options: (row.options ?? {}) as GameOptions,
        status: fromDbStatus(row.status),
        game: persisted?.state ?? null,
        matchStartedAt: persisted?.startedAt ? new Date(persisted.startedAt) : null,
        matchNumber: row.matchNumber,
        version: row.version,
        players,
        rematchRequestedBy: null,
        history,
        chat: persisted?.chat ?? [],
        ai: persisted?.ai ?? null,
        matchmade: persisted?.matchmade ?? false,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        expiresAt: row.expiresAt,
      };
    });
  }

  async saveRoom(room: RoomRecord): Promise<void> {
    const game: PersistedGame | null =
      room.game || room.chat.length || room.ai
        ? { state: room.game, startedAt: room.matchStartedAt?.toISOString() ?? null, chat: room.chat, ai: room.ai, matchmade: room.matchmade }
        : null;
    const data = {
      roomCode: room.code,
      gameType: room.gameType,
      status: toDbStatus(room.status),
      options: room.options as Prisma.InputJsonValue,
      currentGameState: game === null ? Prisma.DbNull : (game as unknown as Prisma.InputJsonValue),
      matchNumber: room.matchNumber,
      version: room.version,
      expiresAt: room.expiresAt,
    };
    const present = room.players.filter((p): p is PlayerRecord => p !== null);
    await this.prisma.$transaction([
      this.prisma.room.upsert({ where: { id: room.id }, create: { id: room.id, ...data }, update: data }),
      this.prisma.player.deleteMany({ where: { roomId: room.id, id: { notIn: present.map((p) => p.id) } } }),
      ...present.map((p) =>
        this.prisma.player.upsert({
          where: { id: p.id },
          create: {
            id: p.id,
            roomId: room.id,
            displayName: p.name,
            playerNumber: p.index + 1,
            sessionTokenHash: p.tokenHash,
            connected: p.connected,
            ready: p.ready,
            joinedAt: p.joinedAt,
          },
          update: { displayName: p.name, connected: p.connected, ready: p.ready },
        }),
      ),
    ]);
  }

  async recordMatch(room: RoomRecord, match: MatchRecord, startedAt: Date, winnerPlayerId: string | null) {
    await this.prisma.match.create({
      data: {
        roomId: room.id,
        matchNumber: match.matchNumber,
        gameType: match.gameType,
        winnerId: winnerPlayerId,
        winnerNumber: match.winner === null ? null : match.winner + 1,
        finalScore: { scores: match.scores, winnerName: match.winnerName, mode: match.mode, difficulty: match.difficulty, durationMs: match.durationMs } as Prisma.InputJsonValue,
        summary: match.summary,
        startedAt,
        finishedAt: new Date(match.finishedAt),
      },
    });
  }

  async deleteRoom(roomId: string) {
    await this.prisma.room.deleteMany({ where: { id: roomId } });
  }

  async deleteExpired(now: Date) {
    const res = await this.prisma.room.deleteMany({
      where: { OR: [{ expiresAt: { lte: now } }, { status: 'CLOSED' }] },
    });
    if (res.count) logger.info('Deleted expired rooms from database', { count: res.count });
    return res.count;
  }

  async close() {
    await this.prisma.$disconnect();
  }
}
