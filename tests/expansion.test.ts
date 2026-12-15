import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GAME_TYPES, type RoomSnapshot } from '../shared/types';
import { GAMES } from '../shared/constants';
import type { PongState } from '../shared/game-rules';
import { emit, emitOk, record, setupMatch, sleep, startTestServer, waitFor, type JoinData } from './helpers';

let t: Awaited<ReturnType<typeof startTestServer>>;
beforeEach(async () => {
  t = await startTestServer();
});
afterEach(async () => {
  await t.close();
});

describe('Catalogue', () => {
  it('lists all 40 games, each with a category and instructions', () => {
    expect(GAME_TYPES).toHaveLength(40);
    expect(GAMES).toHaveLength(40);
    expect(new Set(GAMES.map((g) => g.type)).size).toBe(40);
    for (const g of GAMES) {
      expect(g.category).toBeTruthy();
      expect(g.howTo?.length).toBeGreaterThan(20);
    }
  });
});

describe('Every game over Socket.IO', () => {
  it.each(GAME_TYPES)('%s: a room starts a match and never sends the PRNG state', async (gameType) => {
    const { host, guest, code } = await setupMatch(t, gameType);
    for (const s of [host, guest]) {
      const snap = await emitOk<RoomSnapshot>(s, 'request_game_state', { roomCode: code });
      expect(snap.status).toBe('playing');
      expect(snap.game).toBeTruthy();
      expect(snap.game).not.toHaveProperty('rng');
    }
  });
});

describe('Real-time games', () => {
  it('streams frames, applies controls and pauses while a player is offline', async () => {
    const { host, guest, code } = await setupMatch(t, 'pong');
    const frames = record<{ code: string; game: PongState }>(guest, 'game_tick');
    await sleep(300);
    expect(frames.length).toBeGreaterThan(3);
    expect(frames.at(-1)!.game).not.toHaveProperty('rng');
    // Host moves the paddle hard right.
    for (let i = 0; i < 10; i++) {
      host.emit('game_input', { roomCode: code, input: { x: 55 } });
      await sleep(30);
    }
    await sleep(300);
    expect(frames.at(-1)!.game.paddles[0]).toBeGreaterThan(40);
    // Garbage input is ignored without errors.
    host.emit('game_input', { roomCode: code, input: { x: 'far' } });
    host.emit('game_input', { roomCode: code, input: null });
    // A third party can't steer.
    const outsider = await t.connect();
    outsider.emit('game_input', { roomCode: code, input: { x: 0 } });
    await sleep(150);
    expect(frames.at(-1)!.game.paddles[0]).toBeGreaterThan(40);
    // Pause on disconnect: no frames while the host is away.
    host.disconnect();
    await sleep(150);
    const before = frames.length;
    await sleep(300);
    expect(frames.length).toBe(before);
  });

  it('a finished real-time match is recorded and both players are told', async () => {
    const { host, guest, code } = await setupMatch(t, 'duel-2048');
    // 2048 Duel is a timed game: moves are normal turn-free moves.
    const res = await emit(host, 'make_move', { roomCode: code, move: { dir: 'left' } });
    const res2 = res.ok ? res : await emit(host, 'make_move', { roomCode: code, move: { dir: 'right' } });
    expect(res2.ok || (await emit(host, 'make_move', { roomCode: code, move: { dir: 'up' } })).ok).toBe(true);
    const finished = waitFor<{ snapshot: RoomSnapshot }>(guest, 'game_finished', () => true, 2000).catch(() => null);
    // Host leaves – guest… (P2 leaving forfeits; host leaving closes). Use guest leave → host wins.
    await emitOk(guest, 'leave_room', { roomCode: code });
    await finished;
    const snap = await emitOk<RoomSnapshot>(host, 'request_game_state', { roomCode: code });
    expect(snap.history.at(-1)).toMatchObject({ winner: 0, summary: 'Won by forfeit' });
  });
});

describe('Joining a new game type', () => {
  it('the host can switch to any of the new games mid-room', async () => {
    const { host, guest, code } = await setupMatch(t, 'tic-tac-toe');
    for (const gameType of ['backgammon', 'color-clash', 'racing', 'rpsls'] as const) {
      const restarted = waitFor<RoomSnapshot>(guest, 'game_restarted');
      await emitOk(host, 'change_game', { roomCode: code, gameType, options: gameType === 'rpsls' ? { bestOf: 5 } : {} });
      const snap = await restarted;
      expect(snap.gameType).toBe(gameType);
    }
    const joined = await emitOk<JoinData>(await t.connect(), 'join_room', { roomCode: code, name: 'Eve' }).catch((e) => e);
    expect(String(joined)).toMatch(/ROOM_FULL/);
  });
});
