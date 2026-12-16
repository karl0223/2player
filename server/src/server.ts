import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app';
import type { Config } from './config';
import type { RoomStore } from './database/store';
import { RoomManager } from './rooms/RoomManager';
import { registerSocketHandlers, type IO } from './socket';
import { logger } from './utils/logger';

/** Composes Express + Socket.IO + RoomManager. Used by index.ts and by the integration tests. */
export async function createServer(config: Config, store: RoomStore) {
  const rooms = new RoomManager({ store, secret: config.sessionSecret, roomTtlMs: config.roomTtlMs });
  await rooms.restore();

  const app = createApp(config, rooms);
  const httpServer = http.createServer(app);
  const io: IO = new Server(httpServer, {
    cors: { origin: config.corsOrigins, methods: ['GET', 'POST'] },
    // Survive brief network blips without dropping the socket.
    pingInterval: 20_000,
    pingTimeout: 20_000,
    maxHttpBufferSize: 32 * 1024,
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000, skipMiddlewares: true },
  });

  const sockets = registerSocketHandlers(io, rooms, {
    roomCreateLimit: config.roomCreateLimit,
    matchmakingTimeoutMs: config.matchmakingTimeoutMs,
    matchReadyMs: config.matchReadyMs,
    matchDisconnectGraceMs: config.matchDisconnectGraceMs,
    presenceTtlMs: config.presenceTtlMs,
    presenceBroadcastMs: config.presenceBroadcastMs,
  });

  const cleanupTimer = setInterval(async () => {
    const closed = await rooms.cleanupExpired();
    if (closed.length) {
      logger.info('Expired rooms cleaned up', { count: closed.length });
      sockets.notifyClosed(closed, 'This room expired after a period of inactivity.');
    }
  }, config.cleanupIntervalMs);
  cleanupTimer.unref();

  async function close() {
    clearInterval(cleanupTimer);
    sockets.stop();
    io.emit('room_error', { code: 'SERVER_ERROR', message: 'Server is restarting – you will reconnect automatically.' });
    await new Promise<void>((resolve) => io.close(() => resolve()));
    await rooms.shutdown();
    await store.close();
    if (httpServer.listening) await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }

  return { app, httpServer, io, rooms, close };
}
