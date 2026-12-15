import type { AddressInfo } from 'node:net';
import { io as ioClient, type Socket } from 'socket.io-client';
import { config } from '../server/src/config';
import { MemoryStore } from '../server/src/database/memoryStore';
import { createServer } from '../server/src/server';
import { getGameModule } from '../shared/game-rules';
import type { BaseGameState, ClientToServerEvents, GameType, PlayerIndex, RoomSnapshot, ServerToClientEvents, SessionInfo } from '../shared/types';

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Apply a sequence of [player, move] pairs, asserting each is legal. */
export function play<S extends BaseGameState>(type: GameType, state: S, moves: [PlayerIndex, unknown][]): S {
  const mod = getGameModule(type);
  let s = state;
  for (const [p, m] of moves) {
    const parsed = mod.moveSchema.parse(m);
    const res = mod.applyMove(s, p, parsed);
    if (!res.ok) throw new Error(`Move ${JSON.stringify(m)} by P${p + 1} rejected: ${res.error}`);
    s = res.state as S;
  }
  return s;
}

export function tryMove<S extends BaseGameState>(type: GameType, state: S, p: PlayerIndex, m: unknown) {
  const mod = getGameModule(type);
  const parsed = mod.moveSchema.safeParse(m);
  if (!parsed.success) return { ok: false as const, error: 'schema' };
  return mod.applyMove(state, p, parsed.data) as { ok: true; state: S } | { ok: false; error: string };
}

export async function startTestServer(overrides: Partial<typeof config> = {}) {
  const store = new MemoryStore();
  const server = await createServer({ ...config, port: 0, roomCreateLimit: 1000, ...overrides }, store);
  await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = server.httpServer.address() as AddressInfo;
  const url = `http://127.0.0.1:${port}`;
  const sockets: TestSocket[] = [];
  const connect = async () => {
    const s: TestSocket = ioClient(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    sockets.push(s);
    await new Promise<void>((resolve, reject) => {
      s.once('connect', () => resolve());
      s.once('connect_error', reject);
    });
    return s;
  };
  const close = async () => {
    sockets.forEach((s) => s.disconnect());
    await server.close();
  };
  return { server, store, url, connect, close };
}

type AckRes<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

export function emit<T = unknown>(socket: TestSocket, event: keyof ClientToServerEvents, payload: unknown): Promise<AckRes<T>> {
  return new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (socket as any).emit(event, payload, (res: AckRes<T>) => resolve(res));
  });
}

export async function emitOk<T = unknown>(socket: TestSocket, event: keyof ClientToServerEvents, payload: unknown): Promise<T> {
  const res = await emit<T>(socket, event, payload);
  if (!res.ok) throw new Error(`${String(event)} failed: ${res.error.code} ${res.error.message}`);
  return res.data;
}

export function waitFor<T = unknown>(socket: TestSocket, event: keyof ServerToClientEvents, predicate: (p: T) => boolean = () => true, timeout = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler as never);
      reject(new Error(`Timed out waiting for ${String(event)}`));
    }, timeout);
    const handler = (payload: T) => {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler as never);
      resolve(payload);
    };
    socket.on(event, handler as never);
  });
}

/** Records every payload received for an event. */
export function record<T = unknown>(socket: TestSocket, event: keyof ServerToClientEvents) {
  const items: T[] = [];
  socket.on(event, ((p: T) => items.push(p)) as never);
  return items;
}

export type JoinData = { session: SessionInfo; snapshot: RoomSnapshot };

/** Create a room as Alex, join as Sam, and ready the host so the match starts. */
export async function setupMatch(t: Awaited<ReturnType<typeof startTestServer>>, gameType: GameType, options = {}) {
  const host = await t.connect();
  const guest = await t.connect();
  const created = await emitOk<JoinData>(host, 'create_room', { name: 'Alex', gameType, options });
  const code = created.session.roomCode;
  await emitOk(host, 'player_ready', { roomCode: code, ready: true });
  const started = waitFor<RoomSnapshot>(host, 'game_started');
  const joined = await emitOk<JoinData>(guest, 'join_room', { roomCode: code, name: 'Sam' });
  await started;
  return { host, guest, code, hostToken: created.session.token, guestToken: joined.session.token };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
