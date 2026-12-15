import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../server/src/database/memoryStore';
import { RoomError, RoomManager } from '../server/src/rooms/RoomManager';
import { ROOM_CODE_PATTERN } from '../shared/constants';

function setup(now = () => new Date()) {
  const store = new MemoryStore();
  const rooms = new RoomManager({ store, secret: 'test-secret-test-secret', roomTtlMs: 60 * 60 * 1000, now });
  return { store, rooms };
}

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as RoomError).code;
  }
  return 'NO_ERROR';
};

describe('RoomManager', () => {
  it('creates rooms with secure codes, a host seat and a hashed token', async () => {
    const { rooms, store } = setup();
    const { room, token, index } = rooms.createRoom({ name: 'Alex', gameType: 'connect-four' });
    expect(room.code).toMatch(ROOM_CODE_PATTERN);
    expect(index).toBe(0);
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(room.players[0]!.tokenHash).not.toContain(token);
    expect(room.status).toBe('waiting');
    await rooms.flush();
    expect(store.rooms.size).toBe(1);
    const codes = new Set(Array.from({ length: 200 }, () => rooms.createRoom({ name: 'x', gameType: 'nim' }).room.code));
    expect(codes.size).toBe(200);
  });

  it('assigns the joiner as Player 2 and enforces a capacity of two', () => {
    const { rooms } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'nim' });
    const j = rooms.join(room.code, { name: 'Sam' });
    expect(j.index).toBe(1);
    expect(code(() => rooms.join(room.code, { name: 'Eve' }))).toBe('ROOM_FULL');
    expect(code(() => rooms.join(room.code, { name: 'Eve', token: 'forged-token-forged-token-forged' }))).toBe('ROOM_FULL');
    expect(code(() => rooms.join('ZZZZZZ', { name: 'Eve' }))).toBe('ROOM_NOT_FOUND');
  });

  it('authenticates players by token and allows reconnection to the same seat', () => {
    const { rooms } = setup();
    const { room, token } = rooms.createRoom({ name: 'Alex', gameType: 'nim' });
    const j = rooms.join(room.code, { name: 'Sam' });
    expect(rooms.authenticate(room, token)).toBe(0);
    expect(rooms.authenticate(room, j.token)).toBe(1);
    expect(rooms.authenticate(room, 'x'.repeat(43))).toBeNull();
    const again = rooms.join(room.code, { token: j.token });
    expect(again).toMatchObject({ index: 1, reconnected: true });
  });

  it('starts once both players are ready and alternates the starter each match', () => {
    const { rooms } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'tic-tac-toe' });
    rooms.join(room.code, { name: 'Sam' });
    expect(room.status).toBe('waiting');
    rooms.setReady(room, 0, true);
    expect(room.status).toBe('playing');
    expect(room.game!.turn).toBe(0);
    rooms.restart(room, 0);
    expect(room.matchNumber).toBe(2);
    expect(room.game!.turn).toBe(1);
  });

  it('validates turns and moves on the server', () => {
    const { rooms } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'tic-tac-toe' });
    rooms.setReady(room, 0, true);
    rooms.join(room.code, { name: 'Sam' });
    expect(code(() => rooms.move(room, 1, { cell: 0 }))).toBe('NOT_YOUR_TURN');
    expect(code(() => rooms.move(room, 0, { cell: 'a' }))).toBe('INVALID_INPUT');
    expect(code(() => rooms.move(room, 0, { cell: 0, winner: 0 }))).toBe('INVALID_INPUT');
    rooms.move(room, 0, { cell: 0 });
    expect(code(() => rooms.move(room, 1, { cell: 0 }))).toBe('INVALID_MOVE');
    // Stale version (duplicate submit) is rejected.
    const v = room.version;
    rooms.move(room, 1, { cell: 4 }, v);
    expect(code(() => rooms.move(room, 0, { cell: 8 }, v))).toBe('STALE_STATE');
  });

  it('records results and history, and supports rematch requests', () => {
    const { rooms, store } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'tic-tac-toe' });
    rooms.setReady(room, 0, true);
    rooms.join(room.code, { name: 'Sam' });
    for (const [p, c] of [[0, 0], [1, 3], [0, 1], [1, 4], [0, 2]] as const) rooms.move(room, p, { cell: c });
    expect(room.status).toBe('finished');
    expect(room.history).toHaveLength(1);
    expect(room.history[0]).toMatchObject({ winner: 0, winnerName: 'Alex' });
    expect(code(() => rooms.move(room, 1, { cell: 8 }))).toBe('GAME_NOT_ACTIVE');
    // Guest asks for a rematch; host confirms.
    expect(rooms.restart(room, 1).restarted).toBe(false);
    expect(room.rematchRequestedBy).toBe(1);
    expect(rooms.restart(room, 0).restarted).toBe(true);
    expect(room.status).toBe('playing');
    return rooms.flush().then(() => expect(store.matches).toHaveLength(1));
  });

  it('only the host can restart mid-match or change the game', () => {
    const { rooms } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'nim' });
    rooms.setReady(room, 0, true);
    rooms.join(room.code, { name: 'Sam' });
    expect(code(() => rooms.restart(room, 1))).toBe('NOT_HOST');
    expect(code(() => rooms.changeGame(room, 1, 'sos', {}))).toBe('NOT_HOST');
    rooms.changeGame(room, 0, 'rock-paper-scissors', { bestOf: 5 });
    expect(room.gameType).toBe('rock-paper-scissors');
    expect(room.options).toEqual({ bestOf: 5 });
    expect(room.status).toBe('playing');
  });

  it('player 2 leaving forfeits the match and frees the seat; host leaving closes the room', () => {
    const { rooms } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'nim' });
    rooms.setReady(room, 0, true);
    rooms.join(room.code, { name: 'Sam' });
    const res = rooms.leave(room, 1);
    expect(res.forfeit).toMatchObject({ winner: 0 });
    expect(room.players[1]).toBeNull();
    expect(room.status).toBe('waiting');
    expect(rooms.join(room.code, { name: 'Eve' }).index).toBe(1);
    expect(rooms.leave(room, 0).closed).toBe(true);
    expect(rooms.get(room.code)).toBeUndefined();
  });

  it('expires abandoned rooms', async () => {
    let now = new Date('2026-01-01T00:00:00Z');
    const { rooms, store } = setup(() => now);
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'nim' });
    now = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const closed = await rooms.cleanupExpired();
    expect(closed.map((r) => r.code)).toEqual([room.code]);
    expect(rooms.get(room.code)).toBeUndefined();
    expect(store.rooms.size).toBe(0);
  });

  it('restores active matches (including secrets) after a restart', async () => {
    const { rooms, store } = setup();
    const { room, token } = rooms.createRoom({ name: 'Alex', gameType: 'mastermind' });
    rooms.setReady(room, 0, true);
    rooms.join(room.code, { name: 'Sam' });
    rooms.move(room, 0, { type: 'secret', code: [1, 2, 3, 4] });
    await rooms.flush();
    const restarted = new RoomManager({ store, secret: 'test-secret-test-secret', roomTtlMs: 3600_000 });
    expect(await restarted.restore()).toBe(1);
    const r = restarted.get(room.code)!;
    expect(r.status).toBe('playing');
    expect((r.game as unknown as { secret: number[] }).secret).toEqual([1, 2, 3, 4]);
    expect(r.players.every((p) => p && !p.connected)).toBe(true);
    expect(restarted.authenticate(r, token)).toBe(0);
    restarted.move(r, 1, { type: 'guess', code: [1, 2, 3, 4] });
    expect(r.status).toBe('finished');
  });

  it('AI rooms start immediately, keep the bot seat closed and survive a restart', async () => {
    const { rooms, store } = setup();
    const { room } = rooms.createRoom({ name: 'Kai', gameType: 'connect-four', mode: 'ai', difficulty: 'hard' });
    expect(room.status).toBe('playing');
    expect(room.ai).toEqual({ difficulty: 'hard', seat: 1 });
    expect(code(() => rooms.join(room.code, { name: 'Eve' }))).toBe('ROOM_FULL');
    expect(rooms.setConnection(room, 1, 'x', false).changed).toBe(false);
    expect(code(() => rooms.setDifficulty(room, 1, 'easy'))).not.toBe('NO_ERROR');
    rooms.setDifficulty(room, 0, 'easy');
    expect(room.players[1]!.name).toBe('AI · Easy');
    await rooms.flush();
    const restarted = new RoomManager({ store, secret: 'test-secret-test-secret', roomTtlMs: 3600_000 });
    await restarted.restore();
    const r = restarted.get(room.code)!;
    expect(r.ai).toEqual({ difficulty: 'easy', seat: 1 });
    expect(r.players[1]!.connected).toBe(true);
    expect(r.players[0]!.connected).toBe(false);
    expect(restarted.snapshot(r, 0).ai).toMatchObject({ difficulty: 'easy', seat: 1 });
  });

  it('snapshots strip secrets per viewer', () => {
    const { rooms } = setup();
    const { room } = rooms.createRoom({ name: 'Alex', gameType: 'mastermind' });
    rooms.setReady(room, 0, true);
    rooms.join(room.code, { name: 'Sam' });
    rooms.move(room, 0, { type: 'secret', code: [5, 5, 4, 4] });
    expect(JSON.stringify(rooms.snapshot(room, 1))).not.toContain('[5,5,4,4]');
    expect(JSON.stringify(rooms.snapshot(room, 0))).toContain('[5,5,4,4]');
    expect(JSON.stringify(rooms.snapshot(room, 1))).not.toContain('tokenHash');
  });
});
