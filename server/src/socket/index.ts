import type { Server, Socket } from 'socket.io';
import type { z } from 'zod';
import type {
  ChatMessage,
  ClientToServerEvents,
  PlayerIndex,
  RoomError as RoomErrorPayload,
  ServerToClientEvents,
} from '../../../shared/types';
import { Matchmaker, type Ticket } from '../matchmaking/Matchmaker';
import { KeyedWindowLimiter, TokenBucket } from '../middleware/rateLimit';
import { PresenceError, PresenceTracker } from '../presence/PresenceTracker';
import { BotRunner } from '../rooms/BotRunner';
import { RoomError, type RoomManager } from '../rooms/RoomManager';
import type { RoomRecord } from '../rooms/types';
import { logger } from '../utils/logger';
import { schemas } from '../utils/validation';

interface SocketData {
  roomCode?: string;
  playerIndex?: PlayerIndex;
  bucket: TokenBucket;
  ip: string;
}

export type IO = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AnyAck = ((res: unknown) => void) | undefined;

const errorPayload = (err: unknown): RoomErrorPayload => {
  if (err instanceof RoomError) return { code: err.code, message: err.message };
  logger.error('Unexpected socket handler error', { err: err instanceof Error ? err.stack : String(err) });
  return { code: 'SERVER_ERROR', message: 'Something went wrong on the server.' };
};

export interface SocketOptions {
  roomCreateLimit: number;
  matchmakingTimeoutMs?: number;
  matchReadyMs?: number;
  matchDisconnectGraceMs?: number;
  presenceTtlMs?: number;
  presenceBroadcastMs?: number;
}

export function registerSocketHandlers(io: IO, rooms: RoomManager, opts: SocketOptions) {
  const createLimiter = new KeyedWindowLimiter(opts.roomCreateLimit, 10 * 60_000);
  const pruneTimer = setInterval(() => createLimiter.prune(), 60_000);
  pruneTimer.unref();

  /** Send every seat its own private projection of the room. */
  const emitToRoom = (
    room: RoomRecord,
    event: 'room_updated' | 'game_started' | 'game_updated' | 'game_restarted' | 'room_joined',
  ) => {
    for (const p of room.players) {
      if (!p) continue;
      const snap = rooms.snapshot(room, p.index);
      for (const id of p.socketIds) io.to(id).emit(event, snap);
    }
  };

  const emitPlayerEvent = (
    room: RoomRecord,
    event: 'player_connected' | 'player_disconnected' | 'player_left',
    player: PlayerIndex,
    name: string,
  ) => {
    for (const p of room.players) {
      if (!p) continue;
      const snapshot = rooms.snapshot(room, p.index);
      for (const id of p.socketIds) io.to(id).emit(event, { player, name, snapshot });
    }
  };

  const emitFinished = (room: RoomRecord) => {
    if (!room.game) return;
    for (const p of room.players) {
      if (!p) continue;
      const snapshot = rooms.snapshot(room, p.index);
      for (const id of p.socketIds) io.to(id).emit('game_finished', { winner: room.game.winner, draw: room.game.draw, snapshot });
    }
  };

  const broadcastChat = (room: RoomRecord, message: ChatMessage) => {
    for (const p of room.players) {
      if (!p) continue;
      for (const id of p.socketIds) io.to(id).emit('chat_message', message);
    }
  };

  /** Broadcast the result of a move (human or AI). */
  const afterMove = (room: RoomRecord, turnChanged: boolean, finished: unknown) => {
    emitToRoom(room, 'game_updated');
    if (turnChanged) io.to(room.code).emit('turn_changed', { turn: room.game?.turn ?? null });
    if (finished) emitFinished(room);
  };

  /** Broadcast a move and, in AI rooms, let the bot sign off with a friendly line. */
  const afterAnyMove = (room: RoomRecord, turnChanged: boolean, finished: unknown) => {
    afterMove(room, turnChanged, finished);
    if (finished && room.ai) {
      const humanWon = room.game?.winner === 0;
      const line = room.game?.draw ? 'A draw – well matched! 🤝' : humanWon ? 'Well played – you got me! 👏' : 'GG! Fancy a rematch? 🤖';
      broadcastChat(room, rooms.chat(room, room.ai.seat, line));
    }
  };

  /* ------------------------------ Seat binding ------------------------------ */

  /** Attach a socket to a seat (leaving any previous room). */
  const bindSocket = (s: AppSocket, room: RoomRecord, index: PlayerIndex) => {
    if (s.data.roomCode && s.data.roomCode !== room.code) detachSocket(s);
    s.data.roomCode = room.code;
    s.data.playerIndex = index;
    void s.join(room.code);
    return rooms.setConnection(room, index, s.id, true);
  };

  const detachSocket = (s: AppSocket) => {
    const code = s.data.roomCode;
    const index = s.data.playerIndex;
    s.data.roomCode = undefined;
    s.data.playerIndex = undefined;
    if (!code || index === undefined) return;
    void s.leave(code);
    const room = rooms.get(code);
    if (!room) return;
    const { changed } = rooms.setConnection(room, index, s.id, false);
    const player = room.players[index];
    if (changed && player) {
      emitPlayerEvent(room, 'player_disconnected', index, player.name);
      if (room.matchPending && !player.connected) watchPendingDisconnect(room, index);
    }
  };

  const socketById = (id: string) => io.sockets.sockets.get(id) as AppSocket | undefined;

  /* -------------------------------- Presence -------------------------------- */

  const presence = new PresenceTracker({ ttlMs: opts.presenceTtlMs });
  const matchmaker = new Matchmaker(opts.matchmakingTimeoutMs ?? 5 * 60_000);
  const readyMs = opts.matchReadyMs ?? 30_000;
  const graceMs = opts.matchDisconnectGraceMs ?? 8_000;
  const findLimiter = new KeyedWindowLimiter(120, 10 * 60_000);

  const currentCounts = () => ({ ...presence.counts(), searching: matchmaker.counts() });
  let lastCounts = '';
  const broadcastCounts = (force = false) => {
    const counts = currentCounts();
    const key = JSON.stringify(counts);
    if (!force && key === lastCounts) return;
    lastCounts = key;
    io.emit('presence_counts', counts);
  };
  const presenceTimer = setInterval(() => {
    presence.sweep();
    for (const t of matchmaker.expire()) socketById(t.socketId)?.emit('matchmaking_timeout', { gameType: t.gameType });
    broadcastCounts();
  }, opts.presenceBroadcastMs ?? 1000);
  presenceTimer.unref();

  /* ------------------------------- Matchmaking ------------------------------ */

  interface Pending {
    tickets: [Ticket, Ticket];
    readyTimer: NodeJS.Timeout;
    countdownTimer?: NodeJS.Timeout;
    graceTimers: Partial<Record<PlayerIndex, NodeJS.Timeout>>;
  }
  const pending = new Map<string, Pending>();

  const clearPending = (code: string) => {
    const p = pending.get(code);
    if (!p) return null;
    clearTimeout(p.readyTimer);
    if (p.countdownTimer) clearTimeout(p.countdownTimer);
    Object.values(p.graceTimers).forEach((t) => t && clearTimeout(t));
    pending.delete(code);
    return p;
  };

  /** Is this browser already in a live match (or a match about to start) – in any tab? */
  const activeMatchOf = (clientId: string): RoomRecord | null => {
    for (const id of presence.socketsOf(clientId)) {
      const code = socketById(id)?.data.roomCode;
      const room = code ? rooms.get(code) : undefined;
      if (room && (room.status === 'playing' || room.matchPending)) return room;
    }
    return null;
  };

  /** Pair two tickets: create the room, seat both sockets and tell both players. */
  const createMatch = (a: Ticket, b: Ticket) => {
    const sa = socketById(a.socketId);
    const sb = socketById(b.socketId);
    if (!sa?.connected || !sb?.connected) {
      // One side vanished in the same instant – the other keeps searching.
      for (const [t, s] of [[a, sa], [b, sb]] as const) if (s?.connected) enqueueTicket(t);
      return;
    }
    const { room, tokens } = rooms.createMatchedRoom(a.gameType, { name: a.name }, { name: b.name }, readyMs);
    bindSocket(sa, room, 0);
    bindSocket(sb, room, 1);
    const readyTimer = setTimeout(() => cancelPending(room.code, 'notReady'), readyMs);
    readyTimer.unref?.();
    pending.set(room.code, { tickets: [a, b], readyTimer, graceTimers: {} });
    logger.info('Match made', { code: room.code, game: room.gameType });
    ([[sa, 0, b.name], [sb, 1, a.name]] as const).forEach(([s, index, opponent]) => {
      s.emit('match_found', {
        gameType: room.gameType,
        opponent,
        session: { roomCode: room.code, token: tokens[index], playerIndex: index },
        snapshot: rooms.snapshot(room, index),
      });
    });
    broadcastCounts();
  };

  /** Queue a ticket; matches immediately if someone compatible is waiting. */
  const enqueueTicket = (t: Omit<Ticket, 'expiresAt' | 'joinedAt'> & { joinedAt?: number }) => {
    const { ticket, opponent } = matchmaker.enqueue(t);
    if (opponent) createMatch(opponent, ticket);
    else broadcastCounts();
    return ticket;
  };

  /**
   * A found match fell through before starting. Players who did nothing wrong (still connected,
   * didn't decline, were ready in time) go straight back into the queue with their original place.
   */
  const cancelPending = (code: string, why: 'declined' | 'disconnected' | 'notReady', culprit?: PlayerIndex) => {
    const room = rooms.get(code);
    // Ready window ended while the countdown is already running: let the countdown decide.
    if (why === 'notReady' && room?.startsAt) {
      const p = pending.get(code);
      if (p) {
        p.readyTimer = setTimeout(() => cancelPending(code, 'notReady'), 5_000);
        p.readyTimer.unref?.();
      }
      return;
    }
    const p = clearPending(code);
    if (!p || !room || !room.matchPending) return;
    const reasons = {
      declined: 'Your opponent declined the match.',
      disconnected: 'Your opponent disconnected.',
      notReady: 'Your opponent didn’t get ready in time.',
    };
    for (const index of [0, 1] as PlayerIndex[]) {
      const player = room.players[index];
      const socketIds = [...(player?.socketIds ?? [])];
      // Unseat every socket of this player from the dead room.
      for (const id of socketIds) {
        const s = socketById(id);
        if (s) {
          s.data.roomCode = undefined;
          s.data.playerIndex = undefined;
          void s.leave(code);
        }
      }
      const blameless = index !== culprit && !!player?.connected && (why !== 'notReady' || player.ready);
      if (!blameless || !socketIds.length) continue;
      const ticket = p.tickets[index];
      const s = socketById(socketIds.includes(ticket.socketId) ? ticket.socketId : socketIds[0]);
      if (!s) continue;
      let requeued = false;
      try {
        if (!matchmaker.isSearching(ticket.clientId)) {
          s.emit('match_cancelled', { gameType: room.gameType, reason: reasons[why], requeued: true });
          requeued = true;
          enqueueTicket({ ...ticket, socketId: s.id, joinedAt: ticket.joinedAt });
        }
      } catch {
        if (!requeued) s.emit('match_cancelled', { gameType: room.gameType, reason: reasons[why], requeued: false });
      }
    }
    // A player who timed out on the Ready button is told, but not re-queued.
    if (why === 'notReady') {
      for (const player of room.players) {
        if (!player || player.ready || !player.connected) continue;
        for (const id of player.socketIds) {
          socketById(id)?.emit('match_cancelled', { gameType: room.gameType, reason: 'You didn’t get ready in time.', requeued: false });
        }
      }
    }
    room.players.forEach((pl) => pl?.socketIds.clear());
    rooms.close(room);
    broadcastCounts();
  };

  /** Matchmade rooms: when both are connected and ready, count down and start the match. */
  const scheduleCountdown = (room: RoomRecord) => {
    const p = pending.get(room.code);
    if (!p) return;
    if (p.countdownTimer) clearTimeout(p.countdownTimer);
    p.countdownTimer = undefined;
    if (!rooms.armCountdown(room) || !room.startsAt) return;
    p.countdownTimer = setTimeout(() => {
      const r = rooms.get(room.code);
      if (!r) return;
      if (rooms.beginPendingMatch(r)) {
        clearPending(r.code);
        emitToRoom(r, 'game_started');
        broadcastCounts();
      } else emitToRoom(r, 'room_updated');
    }, Math.max(0, room.startsAt.getTime() - Date.now()));
    p.countdownTimer.unref?.();
  };

  /** A matched player dropped before the start: give them a few seconds to come back. */
  function watchPendingDisconnect(room: RoomRecord, index: PlayerIndex) {
    const p = pending.get(room.code);
    if (!p || p.graceTimers[index]) return;
    emitToRoom(room, 'room_updated');
    const t = setTimeout(() => {
      p.graceTimers[index] = undefined;
      const r = rooms.get(room.code);
      if (r?.matchPending && !r.players[index]?.connected) cancelPending(room.code, 'disconnected', index);
    }, graceMs);
    t.unref?.();
    p.graceTimers[index] = t;
  }

  const bots = new BotRunner(rooms, {
    moved: afterAnyMove,
    thinking: (room) => emitToRoom(room, 'room_updated'),
    say: (room, text) => broadcastChat(room, rooms.chat(room, room.ai!.seat, text)),
  });

  io.on('connection', (socket: AppSocket) => {
    socket.data.bucket = new TokenBucket(30, 15);
    socket.data.ip = (socket.handshake.headers['x-forwarded-for'] as string | undefined)?.split(',').pop()?.trim() || socket.handshake.address;

    /**
     * Wraps a handler with rate limiting, Zod validation and uniform error acks.
     */
    function on<E extends keyof ClientToServerEvents, S extends z.ZodTypeAny>(
      event: E,
      schema: S,
      handler: (data: z.output<S>) => unknown,
    ) {
      const listener = (payload: unknown, ack?: AnyAck) => {
        const reply = typeof ack === 'function' ? ack : undefined;
        if (!socket.data.bucket.take()) {
          const error: RoomErrorPayload = { code: 'RATE_LIMITED', message: 'Slow down a little!' };
          reply ? reply({ ok: false, error }) : socket.emit('room_error', error);
          return;
        }
        const parsed = schema.safeParse(payload);
        if (!parsed.success) {
          const error: RoomErrorPayload = {
            code: 'INVALID_INPUT',
            message: parsed.error.issues[0]?.message ?? 'Invalid request.',
          };
          reply ? reply({ ok: false, error }) : socket.emit('room_error', error);
          return;
        }
        try {
          const data = handler(parsed.data);
          reply?.({ ok: true, data: data ?? null });
        } catch (err) {
          const error = errorPayload(err);
          reply ? reply({ ok: false, error }) : socket.emit('room_error', error);
        }
      };
      socket.on(event, listener as never);
    }

    /** The room + seat this socket authenticated as. Never trusts a seat sent by the client. */
    const seat = (roomCode: string) => {
      if (socket.data.roomCode !== roomCode || socket.data.playerIndex === undefined) {
        throw new RoomError('UNAUTHORIZED', 'Join the room before taking actions.');
      }
      const room = rooms.require(roomCode);
      const index = socket.data.playerIndex;
      if (!room.players[index]?.socketIds.has(socket.id)) throw new RoomError('UNAUTHORIZED', 'Your session is no longer valid.');
      return { room, index };
    };

    const bind = (room: RoomRecord, index: PlayerIndex) => {
      const res = bindSocket(socket, room, index);
      // A matched player came back within the grace period.
      const p = pending.get(room.code);
      if (p?.graceTimers[index]) {
        clearTimeout(p.graceTimers[index]);
        p.graceTimers[index] = undefined;
      }
      if (p) scheduleCountdown(room);
      return res;
    };
    const detach = () => detachSocket(socket);

    /* ----------------------------- Presence ----------------------------- */

    on('presence_hello', schemas.presenceHello, ({ clientId }) => {
      try {
        presence.hello(socket.id, clientId, socket.data.ip);
      } catch (err) {
        if (err instanceof PresenceError) throw new RoomError('RATE_LIMITED', err.message);
        throw err;
      }
      broadcastCounts();
      return currentCounts();
    });

    // Heartbeats are tiny and periodic: own bucket, no ack.
    const beatBucket = new TokenBucket(10, 1);
    socket.on('presence_heartbeat', (payload: unknown) => {
      if (!beatBucket.take()) return;
      const parsed = schemas.presenceHeartbeat.safeParse(payload);
      if (parsed.success) presence.beat(socket.id, parsed.data.game);
    });

    /* --------------------------- Matchmaking ---------------------------- */

    on('find_match', schemas.findMatch, ({ gameType, name }) => {
      const clientId = presence.clientOf(socket.id);
      if (!clientId) throw new RoomError('UNAUTHORIZED', 'Still connecting – try again in a moment.');
      if (!findLimiter.allow(socket.data.ip)) throw new RoomError('RATE_LIMITED', 'Too many searches. Try again in a few minutes.');
      const busy = activeMatchOf(clientId);
      if (busy) {
        throw new RoomError('ALREADY_IN_MATCH', `You're already in a match (room ${busy.code}). Finish or leave it first.`);
      }
      // A finished game or a lobby on this tab is left behind when searching.
      if (socket.data.roomCode) detach();
      presence.beat(socket.id, gameType);
      const ticket = enqueueTicket({ clientId, socketId: socket.id, name, gameType });
      return { queued: true as const, since: new Date(ticket.joinedAt).toISOString(), timeoutAt: new Date(ticket.expiresAt).toISOString() };
    });

    on('cancel_match', schemas.empty, () => {
      const clientId = presence.clientOf(socket.id);
      if (clientId && matchmaker.cancelClient(clientId)) broadcastCounts();
    });

    on('decline_match', schemas.roomOnly, ({ roomCode }) => {
      const { room, index } = seat(roomCode);
      if (!room.matchPending) throw new RoomError('GAME_NOT_ACTIVE', 'This match has already started.');
      cancelPending(roomCode, 'declined', index);
    });

    on('create_room', schemas.createRoom, (data) => {
      if (!createLimiter.allow(socket.data.ip)) {
        throw new RoomError('RATE_LIMITED', 'You are creating rooms too quickly. Try again in a few minutes.');
      }
      const { room, token, index } = rooms.createRoom(data);
      bind(room, index);
      bots.plan(room);
      const snapshot = rooms.snapshot(room, index);
      socket.emit('room_created', snapshot);
      return { session: { roomCode: room.code, token, playerIndex: index }, snapshot };
    });

    on('join_room', schemas.joinRoom, (data) => {
      const room = rooms.require(data.roomCode);
      const wasWaiting = room.status === 'waiting';
      const { index, token, reconnected } = rooms.join(data.roomCode, { name: data.name, token: data.token });
      const { changed } = bind(room, index);
      const player = room.players[index]!;
      const snapshot = rooms.snapshot(room, index);
      socket.emit('room_joined', snapshot);
      // Tell the other seat.
      if (!reconnected || changed) emitPlayerEvent(room, 'player_connected', index, player.name);
      if (wasWaiting && room.status === 'playing') emitToRoom(room, 'game_started');
      bots.plan(room);
      return { session: { roomCode: room.code, token, playerIndex: index }, snapshot };
    });

    on('request_game_state', schemas.roomOnly, ({ roomCode }) => {
      const { room, index } = seat(roomCode);
      return rooms.snapshot(room, index);
    });

    on('player_ready', schemas.ready, ({ roomCode, ready }) => {
      const { room, index } = seat(roomCode);
      const { started } = rooms.setReady(room, index, ready);
      scheduleCountdown(room);
      emitToRoom(room, started ? 'game_started' : 'room_updated');
    });

    on('make_move', schemas.move, ({ roomCode, move, version }) => {
      const { room, index } = seat(roomCode);
      try {
        const { turnChanged, finished } = rooms.move(room, index, move, version);
        bots.plan(room);
        afterAnyMove(room, turnChanged, finished);
      } catch (err) {
        // Resync the offending client so its UI matches the authoritative state.
        if (err instanceof RoomError && (err.code === 'STALE_STATE' || err.code === 'NOT_YOUR_TURN')) {
          socket.emit('game_updated', rooms.snapshot(room, index));
        }
        throw err;
      }
    });

    on('restart_game', schemas.roomOnly, ({ roomCode }) => {
      const { room, index } = seat(roomCode);
      const { restarted } = rooms.restart(room, index);
      bots.plan(room);
      emitToRoom(room, restarted ? 'game_restarted' : 'room_updated');
    });

    on('change_game', schemas.changeGame, ({ roomCode, gameType, options }) => {
      const { room, index } = seat(roomCode);
      rooms.changeGame(room, index, gameType, options);
      bots.plan(room);
      emitToRoom(room, room.status === 'playing' ? 'game_restarted' : 'room_updated');
    });

    on('set_ai_difficulty', schemas.difficulty, ({ roomCode, difficulty }) => {
      const { room, index } = seat(roomCode);
      rooms.setDifficulty(room, index, difficulty);
      bots.plan(room);
      emitToRoom(room, 'game_restarted');
    });

    // Real-time controls: frequent, tiny, fire-and-forget. Own bucket so they never starve other events.
    const inputBucket = new TokenBucket(80, 60);
    socket.on('game_input', (payload: unknown) => {
      if (!inputBucket.take()) return;
      const parsed = schemas.input.safeParse(payload);
      if (!parsed.success) return;
      try {
        const { room, index } = seat(parsed.data.roomCode);
        rooms.input(room, index, parsed.data.input);
      } catch {
        /* ignore stale input */
      }
    });

    // Chat has its own, stricter limit on top of the general per-socket bucket: 5 messages, refilling 1 per 2s.
    const chatBucket = new TokenBucket(5, 0.5);
    on('send_chat', schemas.chat, ({ roomCode, text }) => {
      const { room, index } = seat(roomCode);
      if (!chatBucket.take()) throw new RoomError('RATE_LIMITED', 'You are sending messages too quickly.');
      const message = rooms.chat(room, index, text);
      broadcastChat(room, message);
      return message;
    });

    on('rename', schemas.rename, ({ roomCode, name }) => {
      const { room, index } = seat(roomCode);
      rooms.rename(room, index, name);
      emitToRoom(room, 'room_updated');
    });

    on('leave_room', schemas.roomOnly, ({ roomCode }) => {
      const { room, index } = seat(roomCode);
      // Leaving the Match Found screen is the same as declining.
      if (room.matchPending) return void cancelPending(roomCode, 'declined', index);
      const name = room.players[index]!.name;
      // Detach this socket's binding before the seat disappears.
      room.players[index]!.socketIds.delete(socket.id);
      socket.data.roomCode = undefined;
      socket.data.playerIndex = undefined;
      void socket.leave(roomCode);
      const { closed } = rooms.leave(room, index);
      if (closed) {
        bots.cancel(room);
        io.to(roomCode).emit('room_closed', { reason: `${name} closed the room.` });
        io.in(roomCode).socketsLeave(roomCode);
      } else {
        emitPlayerEvent(room, 'player_left', index, name);
        // Other tabs of the player who left are no longer seated.
        io.in(roomCode).fetchSockets().then((sockets) => {
          for (const s of sockets) {
            if (s.data.playerIndex === index) {
              s.emit('room_closed', { reason: 'You left the room.' });
              s.leave(roomCode);
              s.data.roomCode = undefined;
              s.data.playerIndex = undefined;
            }
          }
        });
      }
    });

    socket.on('disconnect', () => {
      if (matchmaker.cancelSocket(socket.id)) broadcastCounts();
      presence.remove(socket.id);
      detach();
    });
  });

  /* ---------------------------- Real-time loop ---------------------------- */
  const TICK_MS = 33;
  let last = Date.now();
  const loop = setInterval(() => {
    const now = Date.now();
    const dt = now - last;
    last = now;
    for (const room of rooms.liveRooms()) {
      try {
        bots.control(room, dt);
        const { changed, finished } = rooms.tick(room, dt);
        if (finished) {
          afterAnyMove(room, false, finished);
        } else if (changed) {
          for (const p of room.players) {
            if (!p) continue;
            const game = rooms.liveView(room, p.index);
            for (const id of p.socketIds) io.to(id).volatile.emit('game_tick', { code: room.code, matchNumber: room.matchNumber, game });
          }
        }
      } catch (err) {
        logger.error('Real-time tick failed', { room: room.code, err: String(err) });
      }
    }
  }, TICK_MS);
  loop.unref();
  io.engine.on('close', () => clearInterval(loop));

  return {
    stop: () => {
      clearInterval(loop);
      clearInterval(presenceTimer);
      for (const code of [...pending.keys()]) clearPending(code);
      bots.stop();
    },
    /** Notify sockets in rooms that expired. */
    notifyClosed(roomsClosed: RoomRecord[], reason: string) {
      for (const room of roomsClosed) {
        io.to(room.code).emit('room_closed', { reason });
        io.in(room.code).socketsLeave(room.code);
      }
    },
  };
}
