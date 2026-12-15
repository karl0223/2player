import type { Server, Socket } from 'socket.io';
import type { z } from 'zod';
import type {
  ClientToServerEvents,
  PlayerIndex,
  RoomError as RoomErrorPayload,
  ServerToClientEvents,
} from '../../../shared/types';
import { KeyedWindowLimiter, TokenBucket } from '../middleware/rateLimit';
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
      // Leave any previous room first.
      if (socket.data.roomCode && socket.data.roomCode !== room.code) detach();
      socket.data.roomCode = room.code;
      socket.data.playerIndex = index;
      void socket.join(room.code);
      return rooms.setConnection(room, index, socket.id, true);
    };

    const detach = () => {
      const code = socket.data.roomCode;
      const index = socket.data.playerIndex;
      socket.data.roomCode = undefined;
      socket.data.playerIndex = undefined;
      if (!code || index === undefined) return;
      void socket.leave(code);
      const room = rooms.get(code);
      if (!room) return;
      const { changed } = rooms.setConnection(room, index, socket.id, false);
      const player = room.players[index];
      if (changed && player) emitPlayerEvent(room, 'player_disconnected', index, player.name);
    };

    on('create_room', schemas.createRoom, (data) => {
      if (!createLimiter.allow(socket.data.ip)) {
        throw new RoomError('RATE_LIMITED', 'You are creating rooms too quickly. Try again in a few minutes.');
      }
      const { room, token, index } = rooms.createRoom(data);
      bind(room, index);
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
      return { session: { roomCode: room.code, token, playerIndex: index }, snapshot };
    });

    on('request_game_state', schemas.roomOnly, ({ roomCode }) => {
      const { room, index } = seat(roomCode);
      return rooms.snapshot(room, index);
    });

    on('player_ready', schemas.ready, ({ roomCode, ready }) => {
      const { room, index } = seat(roomCode);
      const { started } = rooms.setReady(room, index, ready);
      emitToRoom(room, started ? 'game_started' : 'room_updated');
    });

    on('make_move', schemas.move, ({ roomCode, move, version }) => {
      const { room, index } = seat(roomCode);
      try {
        const { turnChanged, finished } = rooms.move(room, index, move, version);
        emitToRoom(room, 'game_updated');
        if (turnChanged) io.to(room.code).emit('turn_changed', { turn: room.game?.turn ?? null });
        if (finished) emitFinished(room);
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
      emitToRoom(room, restarted ? 'game_restarted' : 'room_updated');
    });

    on('change_game', schemas.changeGame, ({ roomCode, gameType, options }) => {
      const { room, index } = seat(roomCode);
      rooms.changeGame(room, index, gameType, options);
      emitToRoom(room, room.status === 'playing' ? 'game_restarted' : 'room_updated');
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
      for (const p of room.players) {
        if (!p) continue;
        for (const id of p.socketIds) io.to(id).emit('chat_message', message);
      }
      return message;
    });

    on('rename', schemas.rename, ({ roomCode, name }) => {
      const { room, index } = seat(roomCode);
      rooms.rename(room, index, name);
      emitToRoom(room, 'room_updated');
    });

    on('leave_room', schemas.roomOnly, ({ roomCode }) => {
      const { room, index } = seat(roomCode);
      const name = room.players[index]!.name;
      // Detach this socket's binding before the seat disappears.
      room.players[index]!.socketIds.delete(socket.id);
      socket.data.roomCode = undefined;
      socket.data.playerIndex = undefined;
      void socket.leave(roomCode);
      const { closed } = rooms.leave(room, index);
      if (closed) {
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

    socket.on('disconnect', () => detach());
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
        const { changed, finished } = rooms.tick(room, dt);
        if (finished) {
          emitToRoom(room, 'game_updated');
          emitFinished(room);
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
    stop: () => clearInterval(loop),
    /** Notify sockets in rooms that expired. */
    notifyClosed(roomsClosed: RoomRecord[], reason: string) {
      for (const room of roomsClosed) {
        io.to(room.code).emit('room_closed', { reason });
        io.in(room.code).socketsLeave(room.code);
      }
    },
  };
}
