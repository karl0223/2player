import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import type { MatchFoundPayload, PresenceCounts, RoomSnapshot } from '../shared/types';
import { emit, emitOk, record, sleep, startTestServer, waitFor, type TestSocket } from './helpers';

let t: Awaited<ReturnType<typeof startTestServer>>;
afterEach(async () => {
  await t?.close();
});

const fast = { presenceBroadcastMs: 50, matchDisconnectGraceMs: 300 };

/** A connected tab of a browser (`clientId` shared by its tabs). */
async function tab(clientId = randomUUID()) {
  const s = await t.connect();
  await emitOk(s, 'presence_hello', { clientId });
  return Object.assign(s, { clientId });
}

const latest = (s: TestSocket) => {
  const box: { counts: PresenceCounts | null } = { counts: null };
  s.on('presence_counts', (c: PresenceCounts) => (box.counts = c));
  return box;
};

const until = async (fn: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error('condition not met in time');
    await sleep(20);
  }
};

describe('Live presence counts', () => {
  it('counts unique browsers, per game, without duplicates, and drops disconnects', async () => {
    t = await startTestServer(fast);
    const watcher = await tab();
    const box = latest(watcher);
    const a1 = await tab('11111111-1111-4111-8111-111111111111');
    const a2 = await tab('11111111-1111-4111-8111-111111111111'); // same browser, 2nd tab
    const b = await tab();
    await t.connect(); // never identifies → never counted
    await until(() => box.counts?.online === 3);

    a1.emit('presence_heartbeat', { game: 'connect-four' });
    a2.emit('presence_heartbeat', { game: 'connect-four' });
    b.emit('presence_heartbeat', { game: 'reversi' });
    await until(() => box.counts?.games['connect-four'] === 1 && box.counts?.games.reversi === 1);

    a2.emit('presence_heartbeat', { game: 'reversi' }); // same browser on two games: once in each
    await until(() => box.counts?.games.reversi === 2 && box.counts?.games['connect-four'] === 1);

    b.disconnect();
    await until(() => box.counts?.online === 2 && box.counts?.games.reversi === 1);
    a1.disconnect();
    a2.disconnect();
    await until(() => box.counts?.online === 1 && !box.counts?.games.reversi);
  });

  it('stops counting browsers whose heartbeats stop', async () => {
    t = await startTestServer({ ...fast, presenceTtlMs: 300 });
    const watcher = await tab();
    const box = latest(watcher);
    await tab();
    await until(() => box.counts?.online === 2);
    // Keep the watcher alive; the other tab goes silent.
    const keep = setInterval(() => watcher.emit('presence_heartbeat', { game: null }), 100);
    await until(() => box.counts?.online === 1, 2000);
    clearInterval(keep);
  });

  it('caps how many browsers one network address can add', async () => {
    t = await startTestServer(fast);
    for (let i = 0; i < 12; i++) await tab();
    const s = await t.connect();
    expect(await emit(s, 'presence_hello', { clientId: randomUUID() })).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
    expect(await emit(s, 'presence_hello', { clientId: 'not-a-uuid' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
  });
});

describe('Random matchmaking', () => {
  it('matches only players searching for the same game, first come first served', async () => {
    t = await startTestServer(fast);
    const a = await tab();
    const b = await tab();
    const c = await tab();
    const d = await tab();
    const box = latest(d);
    const foundA = record<MatchFoundPayload>(a, 'match_found');
    const foundB = record<MatchFoundPayload>(b, 'match_found');
    await emitOk(a, 'find_match', { gameType: 'tic-tac-toe', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'connect-four', name: 'Ben' });
    await until(() => box.counts?.searching['tic-tac-toe'] === 1 && box.counts?.searching['connect-four'] === 1);
    expect(foundA.length + foundB.length).toBe(0);

    const cFound = waitFor<MatchFoundPayload>(c, 'match_found');
    await emitOk(c, 'find_match', { gameType: 'tic-tac-toe', name: 'Cy' });
    const m = await cFound;
    await until(() => foundA.length === 1);
    expect(m).toMatchObject({ gameType: 'tic-tac-toe', opponent: 'Ana' });
    expect(foundA[0]).toMatchObject({ gameType: 'tic-tac-toe', opponent: 'Cy' });
    expect(foundA[0].session.roomCode).toBe(m.session.roomCode);
    expect(m.snapshot).toMatchObject({ matchmade: true, ai: null, status: 'waiting' });
    expect(m.snapshot.players.every((p) => p && !p.isBot)).toBe(true);
    expect(foundB.length).toBe(0); // the Connect 4 player is still waiting
    await until(() => !box.counts?.searching['tic-tac-toe'] && box.counts?.searching['connect-four'] === 1);
  });

  it('one search per player; never matches a browser with itself', async () => {
    t = await startTestServer(fast);
    const id = randomUUID();
    const tab1 = await tab(id);
    const tab2 = await tab(id);
    const found = record(tab1, 'match_found');
    await emitOk(tab1, 'find_match', { gameType: 'nim', name: 'Me' });
    expect(await emit(tab1, 'find_match', { gameType: 'nim', name: 'Me' })).toMatchObject({ ok: false, error: { code: 'ALREADY_SEARCHING' } });
    expect(await emit(tab2, 'find_match', { gameType: 'nim', name: 'Me' })).toMatchObject({ ok: false, error: { code: 'ALREADY_SEARCHING' } });
    await sleep(150);
    expect(found.length).toBe(0);
    // Unidentified sockets can't search.
    const anon = await t.connect();
    expect(await emit(anon, 'find_match', { gameType: 'nim', name: 'X' })).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
  });

  it('cancel and disconnect remove the search immediately', async () => {
    t = await startTestServer(fast);
    const watcher = await tab();
    const box = latest(watcher);
    const a = await tab();
    const b = await tab();
    await emitOk(a, 'find_match', { gameType: 'reversi', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'gomoku', name: 'Ben' });
    await until(() => box.counts?.searching.reversi === 1 && box.counts?.searching.gomoku === 1);
    await emitOk(a, 'cancel_match', {});
    b.disconnect();
    await until(() => !box.counts?.searching.reversi && !box.counts?.searching.gomoku);
    // Nobody left to match with.
    const c = await tab();
    const found = record(c, 'match_found');
    await emitOk(c, 'find_match', { gameType: 'reversi', name: 'Cy' });
    await sleep(150);
    expect(found.length).toBe(0);
  });

  it('simultaneous searches never produce duplicate matches', async () => {
    t = await startTestServer(fast);
    const players = await Promise.all(Array.from({ length: 8 }, () => tab()));
    const found = players.map((p) => record<MatchFoundPayload>(p, 'match_found'));
    await Promise.all(players.map((p, i) => emitOk(p, 'find_match', { gameType: 'mancala', name: `P${i}` })));
    await until(() => found.every((f) => f.length === 1));
    await sleep(100);
    expect(found.every((f) => f.length === 1)).toBe(true);
    const codes = new Map<string, number>();
    found.forEach((f) => codes.set(f[0].session.roomCode, (codes.get(f[0].session.roomCode) ?? 0) + 1));
    expect(codes.size).toBe(4);
    expect([...codes.values()].every((n) => n === 2)).toBe(true);
  });

  it('Match Found → both ready → countdown → match starts; then players are "in a match"', async () => {
    t = await startTestServer(fast);
    const a = await tab();
    const b = await tab();
    const fa = waitFor<MatchFoundPayload>(a, 'match_found');
    await emitOk(a, 'find_match', { gameType: 'connect-four', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'connect-four', name: 'Ben' });
    const { session } = await fa;
    const code = session.roomCode;
    const counting = waitFor<RoomSnapshot>(b, 'room_updated', (s) => !!s.startsAt);
    await emitOk(a, 'player_ready', { roomCode: code, ready: true });
    await emitOk(b, 'player_ready', { roomCode: code, ready: true });
    const snap = await counting;
    const left = new Date(snap.startsAt!).getTime() - Date.now();
    expect(left).toBeGreaterThan(1500);
    expect(left).toBeLessThanOrEqual(3100);
    const started = await waitFor<RoomSnapshot>(a, 'game_started', undefined, 5000);
    expect(started.status).toBe('playing');
    expect(await emit(a, 'find_match', { gameType: 'nim', name: 'Ana' })).toMatchObject({ ok: false, error: { code: 'ALREADY_IN_MATCH' } });
  }, 10000);

  it('un-readying during the countdown stops it', async () => {
    t = await startTestServer(fast);
    const a = await tab();
    const b = await tab();
    const fa = waitFor<MatchFoundPayload>(a, 'match_found');
    await emitOk(a, 'find_match', { gameType: 'sos', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'sos', name: 'Ben' });
    const code = (await fa).session.roomCode;
    const started = record(a, 'game_started');
    await emitOk(a, 'player_ready', { roomCode: code, ready: true });
    await emitOk(b, 'player_ready', { roomCode: code, ready: true });
    await sleep(500);
    await emitOk(b, 'player_ready', { roomCode: code, ready: false });
    await sleep(3200);
    expect(started.length).toBe(0);
  }, 10000);

  it('declining returns the other player to the queue, keeping their place', async () => {
    t = await startTestServer(fast);
    const a = await tab();
    const b = await tab();
    const fa = waitFor<MatchFoundPayload>(a, 'match_found');
    await emitOk(a, 'find_match', { gameType: 'checkers', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'checkers', name: 'Ben' });
    const code = (await fa).session.roomCode;
    const cancelled = waitFor<{ requeued: boolean; reason: string }>(a, 'match_cancelled');
    await emitOk(b, 'decline_match', { roomCode: code });
    expect(await cancelled).toMatchObject({ requeued: true, reason: expect.stringContaining('declined') });
    // The room is gone and Ana is searching again – the next player meets her.
    const c = await tab();
    const again = waitFor<MatchFoundPayload>(a, 'match_found');
    await emitOk(c, 'find_match', { gameType: 'checkers', name: 'Cy' });
    expect((await again).opponent).toBe('Cy');
    // Ben (who declined) is not searching.
    expect(await emit(b, 'cancel_match', {})).toMatchObject({ ok: true });
  });

  it('a player who disconnects before the start is dropped; the other is re-queued', async () => {
    t = await startTestServer(fast);
    const a = await tab();
    const b = await tab();
    const fa = waitFor<MatchFoundPayload>(a, 'match_found');
    await emitOk(a, 'find_match', { gameType: 'nim', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'nim', name: 'Ben' });
    await fa;
    const cancelled = waitFor<{ requeued: boolean; reason: string }>(a, 'match_cancelled', undefined, 3000);
    b.disconnect();
    expect(await cancelled).toMatchObject({ requeued: true, reason: expect.stringContaining('disconnected') });
  });

  it('players who don’t ready up in time are dropped; ready ones are re-queued', async () => {
    t = await startTestServer({ ...fast, matchReadyMs: 500 });
    const a = await tab();
    const b = await tab();
    const fa = waitFor<MatchFoundPayload>(a, 'match_found');
    await emitOk(a, 'find_match', { gameType: 'nim', name: 'Ana' });
    await emitOk(b, 'find_match', { gameType: 'nim', name: 'Ben' });
    const code = (await fa).session.roomCode;
    await emitOk(a, 'player_ready', { roomCode: code, ready: true });
    const ca = waitFor<{ requeued: boolean }>(a, 'match_cancelled', undefined, 2000);
    const cb = waitFor<{ requeued: boolean }>(b, 'match_cancelled', undefined, 2000);
    expect(await ca).toMatchObject({ requeued: true });
    expect(await cb).toMatchObject({ requeued: false });
  });

  it('searches expire after the configured timeout – no fake opponent is ever created', async () => {
    t = await startTestServer({ ...fast, matchmakingTimeoutMs: 300 });
    const a = await tab();
    const found = record(a, 'match_found');
    const res = await emitOk<{ timeoutAt: string }>(a, 'find_match', { gameType: 'battleship', name: 'Ana' });
    expect(new Date(res.timeoutAt).getTime()).toBeGreaterThan(Date.now());
    await waitFor(a, 'matchmaking_timeout', undefined, 2000);
    expect(found.length).toBe(0);
  });
});
