import { CHAT_HISTORY_LIMIT } from '../../../shared/constants';
import type {
  AiDifficulty,
  ChatMessage,
  GameMode,
  GameOptions,
  GameType,
  MatchRecord,
  PlayerIndex,
  RoomErrorCode,
  RoomInfo,
  RoomSnapshot,
} from '../../../shared/types';
import { other } from '../../../shared/game-rules/common';
import type { RoomStore } from '../database/store';
import { applyRealtimeInput, applyValidatedMove, createGame, isRealtime, summarizeGame, tickGame, viewGame } from '../games/engine';
import { generateRoomCode, generateSessionToken, hashToken, newId, tokenMatches } from '../services/tokens';
import { logger } from '../utils/logger';
import { normalizeOptions } from '../utils/validation';
import type { PlayerRecord, RoomRecord } from './types';

/** Countdown between both matched players readying up and the first match starting. */
export const MATCH_COUNTDOWN_MS = 3000;

export const botName = (d: AiDifficulty) => `AI · ${d[0].toUpperCase()}${d.slice(1)}`;

export class RoomError extends Error {
  constructor(
    public readonly code: RoomErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface RoomManagerOptions {
  store: RoomStore;
  secret: string;
  roomTtlMs: number;
  now?: () => Date;
}

const HISTORY_LIMIT = 50;

/**
 * Authoritative room + match state. Socket-agnostic so it can be unit tested.
 * All mutations happen synchronously in memory (Node's event loop serialises them),
 * then are written through to the store in a per-room ordered queue.
 */
export class RoomManager {
  private readonly rooms = new Map<string, RoomRecord>();
  private readonly chains = new Map<string, Promise<void>>();
  private readonly pendingSaves = new Set<string>();
  /** Real-time rooms paused because a player is offline. */
  private readonly paused = new Set<string>();
  private readonly lastLivePersist = new Map<string, number>();
  private readonly store: RoomStore;
  private readonly secret: string;
  private readonly ttl: number;
  private readonly now: () => Date;

  constructor(opts: RoomManagerOptions) {
    this.store = opts.store;
    this.secret = opts.secret;
    this.ttl = opts.roomTtlMs;
    this.now = opts.now ?? (() => new Date());
  }

  get storeKind() {
    return this.store.kind;
  }

  get size() {
    return this.rooms.size;
  }

  /** Restore active rooms after a server restart. */
  async restore(): Promise<number> {
    const rooms = await this.store.loadActiveRooms(this.now());
    for (const room of rooms) {
      if (room.ai && room.players[room.ai.seat]) room.players[room.ai.seat]!.connected = true;
      room.aiMemory = {};
      // Timers don't survive a restart: a matched room that hadn't started becomes a normal lobby.
      room.matchPending = false;
      room.startsAt = null;
      room.readyBy = null;
      this.rooms.set(room.code, room);
    }
    if (rooms.length) logger.info('Restored active rooms from storage', { count: rooms.length });
    return rooms.length;
  }

  /* ------------------------------------------------------------------ */
  /* Queries                                                             */
  /* ------------------------------------------------------------------ */

  get(code: string): RoomRecord | undefined {
    const room = this.rooms.get(code);
    if (!room || room.status === 'closed') return undefined;
    return room;
  }

  require(code: string): RoomRecord {
    const room = this.get(code);
    if (!room) throw new RoomError('ROOM_NOT_FOUND', 'This room does not exist or has expired.');
    return room;
  }

  info(code: string): RoomInfo | null {
    const room = this.get(code);
    if (!room) return null;
    const count = room.players.filter(Boolean).length;
    return {
      code: room.code,
      gameType: room.gameType,
      status: room.status,
      hostName: room.players[0]?.name ?? null,
      playerCount: count,
      full: count >= 2,
    };
  }

  /** Resolve a session token to a seat in the room, or null. */
  authenticate(room: RoomRecord, token: string): PlayerIndex | null {
    for (const p of room.players) {
      if (p && tokenMatches(token, p.tokenHash, this.secret)) return p.index;
    }
    return null;
  }

  snapshot(room: RoomRecord, viewer: PlayerIndex | null): RoomSnapshot {
    return {
      code: room.code,
      gameType: room.gameType,
      options: { ...room.options },
      status: room.status,
      matchNumber: room.matchNumber,
      version: room.version,
      players: room.players.map((p) =>
        p ? { index: p.index, name: p.name, connected: p.connected, ready: p.ready, isHost: p.index === 0, isBot: room.ai?.seat === p.index } : null,
      ) as RoomSnapshot['players'],
      you: viewer,
      // Each viewer gets a projection with the opponent's secrets removed.
      game: room.game ? viewGame(room.gameType, room.game, viewer) : null,
      rematchRequestedBy: room.rematchRequestedBy,
      history: room.history.slice(-20),
      chat: room.chat.slice(-CHAT_HISTORY_LIMIT),
      ai: room.ai ? { ...room.ai, thinking: !!room.aiThinking } : null,
      matchStartedAt: room.matchStartedAt?.toISOString() ?? null,
      matchmade: !!room.matchmade,
      startsAt: room.matchPending && room.startsAt ? room.startsAt.toISOString() : null,
      readyBy: room.matchPending && room.readyBy ? room.readyBy.toISOString() : null,
      startsInMs: room.matchPending && room.startsAt ? Math.max(0, room.startsAt.getTime() - this.now().getTime()) : null,
      readyInMs: room.matchPending && room.readyBy ? Math.max(0, room.readyBy.getTime() - this.now().getTime()) : null,
      expiresAt: room.expiresAt.toISOString(),
    };
  }

  /* ------------------------------------------------------------------ */
  /* Room lifecycle                                                       */
  /* ------------------------------------------------------------------ */

  createRoom(input: { name: string; gameType: GameType; options?: GameOptions; mode?: GameMode; difficulty?: AiDifficulty }) {
    let code = generateRoomCode();
    while (this.rooms.has(code)) code = generateRoomCode();
    const now = this.now();
    const token = generateSessionToken();
    const room: RoomRecord = {
      id: newId(),
      code,
      gameType: input.gameType,
      options: normalizeOptions(input.gameType, input.options ?? {}),
      status: 'waiting',
      game: null,
      matchStartedAt: null,
      matchNumber: 0,
      version: 0,
      players: [this.newPlayer(0, input.name, token), null],
      rematchRequestedBy: null,
      history: [],
      chat: [],
      ai: null,
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + this.ttl),
    };
    if (input.mode === 'ai') {
      // Single-player: the computer takes seat 2 and the match starts straight away.
      const difficulty = input.difficulty ?? 'medium';
      room.ai = { difficulty, seat: 1 };
      room.players[1] = this.newBot(difficulty);
      room.players[0]!.ready = true;
      this.startMatch(room);
    }
    this.rooms.set(code, room);
    this.persist(room);
    logger.info('Room created', { code, gameType: room.gameType, mode: input.mode ?? 'pvp' });
    return { room, token, index: 0 as PlayerIndex };
  }

  /**
   * Join a room. With a valid token the player reclaims their existing seat (reconnection);
   * otherwise they take the free Player 2 seat if there is one.
   */
  join(code: string, input: { name?: string; token?: string }) {
    const room = this.require(code);
    if (input.token) {
      const index = this.authenticate(room, input.token);
      if (index !== null) {
        const player = room.players[index]!;
        if (input.name && input.name !== player.name) player.name = input.name;
        this.touch(room);
        return { room, index, token: input.token, reconnected: true };
      }
    }
    if (room.players[1]) throw new RoomError('ROOM_FULL', 'This room already has two players.');
    if (!input.name) throw new RoomError('INVALID_INPUT', 'Please enter your name to join.');
    const token = generateSessionToken();
    // Joining via the invitation is the player's confirmation – they're ready.
    room.players[1] = this.newPlayer(1, input.name, token, true);
    room.rematchRequestedBy = null;
    this.touch(room);
    this.maybeStart(room);
    logger.info('Player joined room', { code });
    return { room, index: 1 as PlayerIndex, token, reconnected: false };
  }

  /**
   * Random matchmaking: a room for two strangers. Nobody is ready yet – both confirm on the
   * Match Found screen, then a short countdown starts the match.
   */
  createMatchedRoom(gameType: GameType, a: { name: string }, b: { name: string }, readyWindowMs: number) {
    const host = this.createRoom({ name: a.name, gameType });
    const guest = this.join(host.room.code, { name: b.name });
    const room = host.room;
    room.players[1]!.ready = false;
    room.matchmade = true;
    room.matchPending = true;
    room.startsAt = null;
    room.readyBy = new Date(this.now().getTime() + readyWindowMs);
    this.touch(room);
    return { room, tokens: [host.token, guest.token] as [string, string] };
  }

  /** Matchmade rooms: (re)start the countdown when both players are connected and ready. */
  armCountdown(room: RoomRecord): boolean {
    if (!room.matchPending) return false;
    const [a, b] = room.players;
    const both = !!(a?.ready && b?.ready && a.connected && b.connected);
    if (!both) room.startsAt = null;
    else if (!room.startsAt) room.startsAt = new Date(this.now().getTime() + MATCH_COUNTDOWN_MS);
    return both;
  }

  /** Matchmade rooms: start the first match once the countdown ends, if both are still connected and ready. */
  beginPendingMatch(room: RoomRecord): boolean {
    const [a, b] = room.players;
    if (!room.matchPending || room.status !== 'waiting' || !room.startsAt) return false;
    if (!a?.ready || !b?.ready || !a.connected || !b.connected) {
      room.startsAt = null;
      return false;
    }
    room.matchPending = false;
    room.startsAt = null;
    room.readyBy = null;
    this.startMatch(room);
    return true;
  }

  setConnection(room: RoomRecord, index: PlayerIndex, socketId: string, connected: boolean) {
    const player = room.players[index];
    if (!player || room.ai?.seat === index) return { changed: false };
    const before = player.connected;
    if (connected) player.socketIds.add(socketId);
    else player.socketIds.delete(socketId);
    player.connected = player.socketIds.size > 0;
    // A matched player dropped during the countdown – hold the start.
    if (!player.connected && room.matchPending) room.startsAt = null;
    const changed = before !== player.connected;
    if (changed) this.touch(room);
    return { changed };
  }

  setReady(room: RoomRecord, index: PlayerIndex, ready: boolean) {
    const player = this.requirePlayer(room, index);
    if (room.status === 'playing') throw new RoomError('GAME_NOT_ACTIVE', 'A match is already in progress.');
    player.ready = ready;
    this.touch(room);
    if (room.matchPending) return { started: false, countdown: this.armCountdown(room) };
    return { started: this.maybeStart(room), countdown: false };
  }

  rename(room: RoomRecord, index: PlayerIndex, name: string) {
    this.requirePlayer(room, index).name = name;
    this.touch(room);
  }

  /**
   * Add a chat message from seat `index`. Deliberately does NOT bump the room version,
   * so chatting never makes an in-flight move look stale.
   */
  chat(room: RoomRecord, index: PlayerIndex, text: string): ChatMessage {
    const player = this.requirePlayer(room, index);
    const message: ChatMessage = { id: newId(), player: index, name: player.name, text, sentAt: this.now().toISOString() };
    room.chat.push(message);
    if (room.chat.length > CHAT_HISTORY_LIMIT) room.chat.splice(0, room.chat.length - CHAT_HISTORY_LIMIT);
    const now = this.now();
    room.updatedAt = now;
    room.expiresAt = new Date(now.getTime() + this.ttl);
    this.persist(room);
    return message;
  }

  /** Apply a move from the authenticated seat `index`. */
  move(room: RoomRecord, index: PlayerIndex, rawMove: unknown, version?: number) {
    this.requirePlayer(room, index);
    if (room.status !== 'playing' || !room.game) throw new RoomError('GAME_NOT_ACTIVE', 'There is no match in progress.');
    const before = room.game;
    // For turn-based phases the client must have seen the latest state (prevents duplicate/stale submits).
    if (version !== undefined && before.turn !== null && version !== room.version) {
      throw new RoomError('STALE_STATE', 'The board changed – your view has been refreshed.');
    }
    const result = applyValidatedMove(room.gameType, before, index, rawMove);
    if (!result.ok) throw new RoomError(result.code, result.message);
    room.game = result.state;
    let finishedMatch: MatchRecord | null = null;
    if (room.game.finished) {
      room.status = 'finished';
      finishedMatch = this.recordFinished(room);
    }
    this.touch(room);
    return { turnChanged: before.turn !== room.game.turn, finished: finishedMatch };
  }

  /* ------------------------------------------------------------------ */
  /* Real-time games                                                     */
  /* ------------------------------------------------------------------ */

  /** Rooms whose current match is simulated continuously by the server. */
  liveRooms(): RoomRecord[] {
    return [...this.rooms.values()].filter((r) => r.status === 'playing' && r.game && !r.game.finished && isRealtime(r.gameType));
  }

  /** Just the per-player game view (cheap; used for real-time frames). */
  liveView(room: RoomRecord, viewer: PlayerIndex): unknown {
    return room.game ? viewGame(room.gameType, room.game, viewer) : null;
  }

  /** Store continuous controls (no version bump, no broadcast – the next tick carries the result). */
  input(room: RoomRecord, index: PlayerIndex, input: unknown): boolean {
    this.requirePlayer(room, index);
    if (room.status !== 'playing' || !room.game) return false;
    return applyRealtimeInput(room.gameType, room.game, index, input);
  }

  /**
   * Advance a real-time match. Paused while either player is offline (a short countdown
   * is shown when play resumes). Returns whether a frame should be sent and any finished match.
   */
  tick(room: RoomRecord, dtMs: number): { changed: boolean; finished: MatchRecord | null } {
    const game = room.game;
    if (!game || room.status !== 'playing' || game.finished) return { changed: false, finished: null };
    const bothOnline = room.players.every((p) => p?.connected);
    if (!bothOnline) {
      this.paused.add(room.id);
      return { changed: false, finished: null };
    }
    if (this.paused.delete(room.id)) {
      const g = game as unknown as { countdownMs?: number; banner?: string | null };
      if (typeof g.countdownMs === 'number') {
        g.countdownMs = Math.max(g.countdownMs, 2000);
        g.banner = 'Resuming…';
      }
    }
    const changed = tickGame(room.gameType, game, dtMs);
    if (game.finished) {
      room.status = 'finished';
      const finished = this.recordFinished(room);
      this.touch(room);
      return { changed: true, finished };
    }
    const now = Date.now();
    if (now - (this.lastLivePersist.get(room.id) ?? 0) > 3000) {
      this.lastLivePersist.set(room.id, now);
      this.persist(room);
    }
    return { changed, finished: null };
  }

  /**
   * The host restarts immediately (mid-match or after it). Player 2 can only request a rematch
   * after a match ends; if the host already asked, P2's request starts it.
   */
  restart(room: RoomRecord, index: PlayerIndex): { restarted: boolean } {
    this.requirePlayer(room, index);
    if (!room.players[1]) throw new RoomError('GAME_NOT_ACTIVE', 'Wait for your friend to join first.');
    if (index === 0 || room.rematchRequestedBy === 0) {
      this.startMatch(room);
      return { restarted: true };
    }
    if (room.status !== 'finished') throw new RoomError('NOT_HOST', 'Only the room creator can restart a match in progress.');
    room.rematchRequestedBy = 1;
    this.touch(room);
    return { restarted: false };
  }

  /** Single-player rooms: switch AI difficulty and start a fresh match. */
  setDifficulty(room: RoomRecord, index: PlayerIndex, difficulty: AiDifficulty) {
    this.requirePlayer(room, index);
    if (!room.ai) throw new RoomError('INVALID_INPUT', 'This room has no AI opponent.');
    if (index !== 0) throw new RoomError('NOT_HOST', 'Only the room creator can change the difficulty.');
    room.ai.difficulty = difficulty;
    room.players[room.ai.seat]!.name = botName(difficulty);
    this.startMatch(room);
  }

  changeGame(room: RoomRecord, index: PlayerIndex, gameType: GameType, options: GameOptions) {
    this.requirePlayer(room, index);
    if (index !== 0) throw new RoomError('NOT_HOST', 'Only the room creator can change the game.');
    room.gameType = gameType;
    room.options = normalizeOptions(gameType, options);
    if (room.players[1]) this.startMatch(room);
    else {
      room.game = null;
      room.status = 'waiting';
      this.touch(room);
    }
  }

  /**
   * Voluntary leave. The host leaving closes the room; Player 2 leaving frees the seat
   * (forfeiting a match in progress).
   */
  leave(room: RoomRecord, index: PlayerIndex): { closed: boolean; forfeit: MatchRecord | null } {
    this.requirePlayer(room, index);
    if (index === 0) {
      this.close(room);
      return { closed: true, forfeit: null };
    }
    let forfeit: MatchRecord | null = null;
    if (room.status === 'playing' && room.game && !room.game.finished) {
      room.game.finished = true;
      room.game.turn = null;
      room.game.winner = other(index);
      room.game.draw = false;
      forfeit = this.recordFinished(room, 'Won by forfeit');
    }
    room.players[1] = null;
    room.game = null;
    room.status = 'waiting';
    room.rematchRequestedBy = null;
    if (room.players[0]) room.players[0].ready = false;
    this.touch(room);
    return { closed: false, forfeit };
  }

  close(room: RoomRecord) {
    room.status = 'closed';
    this.rooms.delete(room.code);
    this.enqueue(room.id, () => this.store.deleteRoom(room.id));
    logger.info('Room closed', { code: room.code });
  }

  /** Remove expired rooms from memory and storage. Returns the codes that were closed. */
  async cleanupExpired(): Promise<RoomRecord[]> {
    const now = this.now();
    const expired = [...this.rooms.values()].filter((r) => r.expiresAt <= now);
    for (const room of expired) this.close(room);
    await this.flush();
    await this.store.deleteExpired(now).catch((err) => logger.error('Cleanup failed', { err: String(err) }));
    return expired;
  }

  /** Wait for all queued writes – used for graceful shutdown and tests. */
  async flush() {
    while (this.chains.size) await Promise.all([...this.chains.values()]);
  }

  /** Mark everyone offline (graceful shutdown) and persist. */
  async shutdown() {
    for (const room of this.rooms.values()) {
      room.players.forEach((p) => {
        if (p) {
          p.connected = false;
          p.socketIds.clear();
        }
      });
      this.persist(room);
    }
    await this.flush();
  }

  /* ------------------------------------------------------------------ */
  /* Internals                                                           */
  /* ------------------------------------------------------------------ */

  private newPlayer(index: PlayerIndex, name: string, token: string, ready = false): PlayerRecord {
    return {
      id: newId(),
      index,
      name,
      tokenHash: hashToken(token, this.secret),
      connected: false,
      ready,
      joinedAt: this.now(),
      socketIds: new Set(),
    };
  }

  private newBot(difficulty: AiDifficulty): PlayerRecord {
    return {
      id: newId(),
      index: 1,
      name: botName(difficulty),
      // A random, never-shared token: nobody can take over the AI's seat.
      tokenHash: hashToken(generateSessionToken(), this.secret),
      connected: true,
      ready: true,
      joinedAt: this.now(),
      socketIds: new Set(),
    };
  }

  private requirePlayer(room: RoomRecord, index: PlayerIndex) {
    const p = room.players[index];
    if (!p) throw new RoomError('NOT_IN_ROOM', 'You are not a player in this room.');
    return p;
  }

  private maybeStart(room: RoomRecord): boolean {
    const [a, b] = room.players;
    if (room.status === 'waiting' && a?.ready && b?.ready) {
      this.startMatch(room);
      return true;
    }
    return false;
  }

  private startMatch(room: RoomRecord) {
    // Alternate who goes first (and the Mastermind codemaker) every match.
    const starter = (room.matchNumber % 2) as PlayerIndex;
    room.matchNumber += 1;
    room.game = createGame(room.gameType, room.options, starter);
    room.matchStartedAt = this.now();
    room.status = 'playing';
    room.rematchRequestedBy = null;
    room.players.forEach((p) => p && (p.ready = true));
    room.aiMemory = {};
    this.touch(room);
  }

  private recordFinished(room: RoomRecord, summaryOverride?: string): MatchRecord {
    const g = room.game!;
    const winnerPlayer = g.winner === null ? null : room.players[g.winner];
    const record: MatchRecord = {
      matchNumber: room.matchNumber,
      gameType: room.gameType,
      winner: g.winner,
      winnerName: winnerPlayer?.name ?? null,
      draw: g.draw,
      scores: [...g.scores] as [number, number],
      summary: summaryOverride ?? summarizeGame(room.gameType, g),
      finishedAt: this.now().toISOString(),
      mode: room.ai ? 'ai' : 'pvp',
      ...(room.ai ? { difficulty: room.ai.difficulty } : {}),
      durationMs: room.matchStartedAt ? this.now().getTime() - room.matchStartedAt.getTime() : undefined,
    };
    room.history.push(record);
    if (room.history.length > HISTORY_LIMIT) room.history.splice(0, room.history.length - HISTORY_LIMIT);
    const startedAt = room.matchStartedAt ?? this.now();
    // Make sure the room row exists before the match row (ordered queue).
    this.persist(room);
    this.enqueue(room.id, () => this.store.recordMatch(room, record, startedAt, winnerPlayer?.id ?? null));
    return record;
  }

  private touch(room: RoomRecord) {
    const now = this.now();
    room.version += 1;
    room.updatedAt = now;
    room.expiresAt = new Date(now.getTime() + this.ttl);
    this.persist(room);
  }

  /** Coalesced, ordered write of the room's latest state. */
  private persist(room: RoomRecord) {
    if (this.pendingSaves.has(room.id)) return;
    this.pendingSaves.add(room.id);
    this.enqueue(room.id, async () => {
      this.pendingSaves.delete(room.id);
      if (room.status === 'closed') return;
      await this.store.saveRoom(room);
    });
  }

  private enqueue(roomId: string, task: () => Promise<unknown>) {
    const prev = this.chains.get(roomId) ?? Promise.resolve();
    const next = prev
      .then(task)
      .then(() => undefined)
      .catch((err) => logger.error('Persistence error', { roomId, err: String(err) }));
    this.chains.set(roomId, next);
    void next.finally(() => {
      if (this.chains.get(roomId) === next) this.chains.delete(roomId);
    });
  }
}
