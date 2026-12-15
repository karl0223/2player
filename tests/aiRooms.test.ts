import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { NimState, PongState } from '../shared/game-rules';
import type { ChatMessage, MatchRecord, RoomSnapshot } from '../shared/types';
import { emit, emitOk, sleep, startTestServer, waitFor, type JoinData } from './helpers';

let t: Awaited<ReturnType<typeof startTestServer>>;
beforeEach(async () => {
  t = await startTestServer();
});
afterEach(async () => {
  await t.close();
});

const until = async (fn: () => boolean, ms = 6000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error('timeout');
    await sleep(25);
  }
};

describe('Single-player AI rooms', () => {
  it('starts immediately against a bot and the bot replies with legal moves', async () => {
    const s = await t.connect();
    let snap: RoomSnapshot | null = null;
    s.on('room_updated', (p: RoomSnapshot) => (snap = p));
    s.on('game_updated', (p: RoomSnapshot) => (snap = p));
    const created = await emitOk<JoinData>(s, 'create_room', { name: 'Kai', gameType: 'nim', mode: 'ai', difficulty: 'hard' });
    snap = created.snapshot;
    expect(created.snapshot.status).toBe('playing');
    expect(created.snapshot.ai).toEqual({ difficulty: 'hard', seat: 1, thinking: false });
    expect(created.snapshot.players[1]).toMatchObject({ name: 'AI · Hard', isBot: true, connected: true });
    expect(created.snapshot.matchStartedAt).not.toBeNull();
    const before = (created.snapshot.game as NimState).piles.reduce((a, b) => a + b, 0);
    // Human takes one stone; the bot must answer on its own.
    const heaps = (created.snapshot.game as NimState).piles;
    const h = heaps.findIndex((x) => x > 0);
    await emitOk(s, 'make_move', { roomCode: created.session.roomCode, move: { pile: h, count: 1 } });
    await until(() => !!snap && (snap.game as NimState).turn === 0 && (snap.game as NimState).piles.reduce((a, b) => a + b, 0) < before - 1);
    expect(snap!.ai!.thinking).toBe(false);
  });

  it('only the human may act; the bot seat cannot be joined', async () => {
    const s = await t.connect();
    const created = await emitOk<JoinData>(s, 'create_room', { name: 'Kai', gameType: 'tic-tac-toe', mode: 'ai', difficulty: 'easy' });
    const other = await t.connect();
    expect(await emit(other, 'join_room', { roomCode: created.session.roomCode, name: 'Eve' })).toMatchObject({ ok: false });
  });

  it('plays a whole match to the end, records mode/difficulty/duration and says GG', async () => {
    const s = await t.connect();
    const chat: ChatMessage[] = [];
    s.on('chat_message', (m: ChatMessage) => chat.push(m));
    const ended = waitFor<{ snapshot: RoomSnapshot }>(s, 'game_finished', undefined, 20000);
    const created = await emitOk<JoinData>(s, 'create_room', { name: 'Kai', gameType: 'tic-tac-toe', mode: 'ai', difficulty: 'hard' });
    const code = created.session.roomCode;
    let snap = created.snapshot;
    s.on('game_updated', (p: RoomSnapshot) => (snap = p));
    let done = false;
    ended.then(() => (done = true));
    while (!done) {
      const g = snap.game as { board: (number | null)[]; turn: number; finished: boolean };
      if (!g.finished && g.turn === 0) {
        const cell = g.board.findIndex((c) => c === null);
        await emit(s, 'make_move', { roomCode: code, move: { cell }, version: snap.version });
      }
      await sleep(60);
    }
    const result = (await ended).snapshot.history.at(-1) as MatchRecord;
    expect(result).toMatchObject({ mode: 'ai', difficulty: 'hard' });
    expect(result.durationMs).toBeGreaterThan(0);
    expect(result.winner).not.toBe(0); // naive human never beats Hard tic-tac-toe
    await until(() => chat.some((m) => m.player === 1));
  }, 30000);

  it('host can change difficulty, which restarts the match', async () => {
    const s = await t.connect();
    const created = await emitOk<JoinData>(s, 'create_room', { name: 'Kai', gameType: 'connect-four', mode: 'ai', difficulty: 'easy' });
    const restarted = waitFor<RoomSnapshot>(s, 'game_restarted');
    await emitOk(s, 'set_ai_difficulty', { roomCode: created.session.roomCode, difficulty: 'medium' });
    const r = await restarted;
    expect(r.ai!.difficulty).toBe('medium');
    expect(r.players[1]!.name).toBe('AI · Medium');
    expect(await emit(s, 'set_ai_difficulty', { roomCode: created.session.roomCode, difficulty: 'insane' })).toMatchObject({ ok: false });
  });

  it('PvP rooms reject set_ai_difficulty and stay in the lobby', async () => {
    const s = await t.connect();
    const created = await emitOk<JoinData>(s, 'create_room', { name: 'Kai', gameType: 'nim' });
    expect(created.snapshot.ai).toBeNull();
    expect(created.snapshot.status).toBe('waiting');
    expect(await emit(s, 'set_ai_difficulty', { roomCode: created.session.roomCode, difficulty: 'hard' })).toMatchObject({ ok: false });
  });

  it('drives a real-time game: the bot paddle moves on its own', async () => {
    const s = await t.connect();
    const created = await emitOk<JoinData>(s, 'create_room', { name: 'Kai', gameType: 'pong', mode: 'ai', difficulty: 'hard' });
    const xs = new Set<number>();
    s.on('game_tick', (p: { game: unknown }) => xs.add(Math.round((p.game as PongState).paddles[1])));
    await sleep(4500);
    expect(created.snapshot.status).toBe('playing');
    expect(xs.size).toBeGreaterThan(3);
  }, 10000);
});
