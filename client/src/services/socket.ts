import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, RoomError, ServerToClientEvents } from '@shared/types';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** One socket for the whole app. Same origin in dev (Vite proxy) and production (Express). */
export function createSocket(): AppSocket {
  return io({
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 4000,
    timeout: 10_000,
    // Connected by SocketProvider on mount.
    autoConnect: false,
  });
}

export class SocketRequestError extends Error {
  constructor(public readonly error: RoomError) {
    super(error.message);
  }
}

type AckResponse<T> = { ok: true; data: T } | { ok: false; error: RoomError };

/** Emit an event and resolve with the server's acknowledgement (or reject with a RoomError). */
export function request<T>(socket: AppSocket, event: keyof ClientToServerEvents, payload: unknown, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (socket.timeout(timeoutMs) as any).emit(event, payload, (err: Error | null, res: AckResponse<T>) => {
      if (err) return reject(new SocketRequestError({ code: 'SERVER_ERROR', message: 'The server did not respond. Check your connection.' }));
      if (res.ok) resolve(res.data);
      else reject(new SocketRequestError(res.error));
    });
  });
}

export const errorMessage = (err: unknown) =>
  err instanceof SocketRequestError ? err.error.message : err instanceof Error ? err.message : 'Something went wrong.';
