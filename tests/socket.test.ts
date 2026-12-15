import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BattleshipView, MastermindView, RpsView, TicTacToeState } from '../shared/game-rules';
import { FLEET, type PlacedShip } from '../shared/game-rules';
import type { ChatMessage, RoomInfo, RoomSnapshot } from '../shared/types';
import { emit, emitOk, record, setupMatch, sleep, startTestServer, waitFor, type JoinData } from './helpers';

let t: Awaited<ReturnType<typeof startTestServer>>;
beforeEach(async () => {
  t = await startTestServer();
});
afterEach(async () => {
  await t.close();
});

const fleet = (row0: number): PlacedShip[] => FLEET.map((f, i) => ({ id: f.id, row: row0 + i, col: 0, orientation: 'h' }));

describe('HTTP API', () => {
  it('serves health and room info', async () => {
    const health = await fetch(`${t.url}/api/health`).then((r) => r.json());
    expect(health).toMatchObject({ ok: true, storage: 'memory' });
    const s = await t.connect();
    const { session } = await emitOk<JoinData>(s, 'create_room', { name: 'Alex', gameType: 'gomoku' });
    const info = (await fetch(`${t.url}/api/rooms/${session.roomCode}`).then((r) => r.json())) as RoomInfo;
    expect(info).toEqual({ code: session.roomCode, gameType: 'gomoku', status: 'waiting', hostName: 'Alex', playerCount: 1, full: false });
    expect((await fetch(`${t.url}/api/rooms/ZZZZZZ`)).status).toBe(404);
    expect((await fetch(`${t.url}/api/rooms/bad!`)).status).toBe(400);
  });

  it('sets security headers', async () => {
    const res = await fetch(`${t.url}/api/health`);
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-powered-by')).toBeNull();
  });
});

describe('Rooms over Socket.IO', () => {
  it('creates a room and lets a second player join via the code', async () => {
    const host = await t.connect();
    const created = await emitOk<JoinData>(host, 'create_room', { name: '  Alex  ', gameType: 'tic-tac-toe' });
    expect(created.snapshot.players[0]).toMatchObject({ name: 'Alex', isHost: true, connected: true });
    expect(created.session.playerIndex).toBe(0);
    const guest = await t.connect();
    const notified = waitFor<{ player: number; snapshot: RoomSnapshot }>(host, 'player_connected');
    const joined = await emitOk<JoinData>(guest, 'join_room', { roomCode: created.session.roomCode.toLowerCase(), name: 'Sam' });
    expect(joined.session.playerIndex).toBe(1);
    expect((await notified).snapshot.players[1]).toMatchObject({ name: 'Sam', connected: true, ready: true });
  });

  it('rejects invalid input', async () => {
    const s = await t.connect();
    expect(await emit(s, 'create_room', { name: '', gameType: 'nim' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    expect(await emit(s, 'create_room', { name: 'A', gameType: 'chess' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    expect(await emit(s, 'join_room', { roomCode: 'AB' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    const created = await emitOk<JoinData>(s, 'create_room', { name: '<b>Al‮ex</b>', gameType: 'nim' });
    expect(created.snapshot.players[0]!.name).toBe('bAlex/b');
  });

  it('prevents a third player from joining a full room', async () => {
    const { code } = await setupMatch(t, 'nim');
    const third = await t.connect();
    expect(await emit(third, 'join_room', { roomCode: code, name: 'Eve' })).toMatchObject({ ok: false, error: { code: 'ROOM_FULL' } });
    // And they cannot act in the room.
    expect(await emit(third, 'make_move', { roomCode: code, move: { pile: 0, count: 1 } })).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
  });

  it('prevents impersonation: moves always come from the authenticated seat', async () => {
    const { host, guest, code } = await setupMatch(t, 'tic-tac-toe');
    // It's the host's turn; the guest cannot move even if they try to claim seat 0.
    expect(await emit(guest, 'make_move', { roomCode: code, move: { cell: 0 }, player: 0 })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    expect(await emit(guest, 'make_move', { roomCode: code, move: { cell: 0 } })).toMatchObject({ ok: false, error: { code: 'NOT_YOUR_TURN' } });
    // Clients cannot submit results.
    expect(await emit(host, 'make_move', { roomCode: code, move: { cell: 0, winner: 0 } })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    // A socket bound to another room cannot act here.
    const other = await t.connect();
    await emitOk(other, 'create_room', { name: 'Eve', gameType: 'nim' });
    expect(await emit(other, 'make_move', { roomCode: code, move: { cell: 0 } })).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
  });

  it('synchronises identical game state to both players and declares the winner', async () => {
    const { host, guest, code } = await setupMatch(t, 'tic-tac-toe');
    const hostUpdates = record<RoomSnapshot>(host, 'game_updated');
    const guestUpdates = record<RoomSnapshot>(guest, 'game_updated');
    const finished = waitFor<{ winner: number; snapshot: RoomSnapshot }>(guest, 'game_finished');
    for (const [s, cell] of [[host, 0], [guest, 3], [host, 1], [guest, 4], [host, 2]] as const) {
      await emitOk(s, 'make_move', { roomCode: code, move: { cell } });
    }
    const result = await finished;
    expect(result.winner).toBe(0);
    expect(result.snapshot.status).toBe('finished');
    expect(result.snapshot.history[0]).toMatchObject({ winner: 0, winnerName: 'Alex' });
    await sleep(50);
    expect(hostUpdates.length).toBe(5);
    expect(guestUpdates.at(-1)!.game).toEqual(hostUpdates.at(-1)!.game);
    expect((hostUpdates.at(-1)!.game as TicTacToeState).winningLine).toEqual([0, 1, 2]);
  });

  it('rejects duplicate (double-click) moves and invalid moves', async () => {
    const { host, code } = await setupMatch(t, 'connect-four');
    const snap = await emitOk<RoomSnapshot>(host, 'request_game_state', { roomCode: code });
    const [a, b] = await Promise.all([
      emit(host, 'make_move', { roomCode: code, move: { column: 3 }, version: snap.version }),
      emit(host, 'make_move', { roomCode: code, move: { column: 3 }, version: snap.version }),
    ]);
    expect(a.ok).toBe(true);
    expect(b).toMatchObject({ ok: false });
    const state = await emitOk<RoomSnapshot>(host, 'request_game_state', { roomCode: code });
    expect((state.game as { moveCount: number }).moveCount).toBe(1);
  });

  it('handles simultaneous Rock Paper Scissors picks and hides the pending choice', async () => {
    const { host, guest, code } = await setupMatch(t, 'rock-paper-scissors', { bestOf: 3 });
    const guestSees = record<RoomSnapshot>(guest, 'game_updated');
    await emitOk(host, 'make_move', { roomCode: code, move: { choice: 'rock' } });
    await sleep(30);
    const v = guestSees.at(-1)!.game as RpsView;
    expect(v.chosen).toEqual([true, false]);
    expect(JSON.stringify(guestSees.at(-1)!.game)).not.toContain('rock');
    // Second round: both pick at exactly the same time.
    await emitOk(guest, 'make_move', { roomCode: code, move: { choice: 'scissors' } });
    const both = await Promise.all([
      emit(host, 'make_move', { roomCode: code, move: { choice: 'paper' } }),
      emit(guest, 'make_move', { roomCode: code, move: { choice: 'rock' } }),
    ]);
    expect(both.every((r) => r.ok)).toBe(true);
    const state = (await emitOk<RoomSnapshot>(host, 'request_game_state', { roomCode: code })).game as RpsView;
    expect(state.rounds).toHaveLength(2);
    expect(state.scores).toEqual([2, 0]);
    expect(state.finished).toBe(true);
  });

  it('never broadcasts Battleship ship positions to the opponent', async () => {
    const { host, guest, code } = await setupMatch(t, 'battleship');
    const guestPayloads: string[] = [];
    guest.onAny((_e, ...args) => guestPayloads.push(JSON.stringify(args)));
    await emitOk(host, 'make_move', { roomCode: code, move: { type: 'place', ships: fleet(0) } });
    await emitOk(guest, 'make_move', { roomCode: code, move: { type: 'place', ships: fleet(5) } });
    await emitOk(host, 'make_move', { roomCode: code, move: { type: 'fire', row: 9, col: 9 } });
    await sleep(50);
    const view = (await emitOk<RoomSnapshot>(guest, 'request_game_state', { roomCode: code })).game as BattleshipView;
    expect(view.boards[0].ships).toBeNull();
    expect(view.boards[1].ships).toHaveLength(5);
    // The host fleet is in rows 0-4 at column 0: no payload to the guest may contain those placements.
    for (const p of guestPayloads) expect(p).not.toMatch(/"id":"carrier","row":0,"col":0/);
    // Can't fire out of turn or twice at the same square.
    expect(await emit(host, 'make_move', { roomCode: code, move: { type: 'fire', row: 0, col: 9 } })).toMatchObject({ ok: false });
  });

  it('never sends the Mastermind secret to the codebreaker', async () => {
    const { host, guest, code } = await setupMatch(t, 'mastermind');
    const guestPayloads: string[] = [];
    guest.onAny((_e, ...args) => guestPayloads.push(JSON.stringify(args)));
    await emitOk(host, 'make_move', { roomCode: code, move: { type: 'secret', code: [5, 0, 5, 1] } });
    await emitOk(guest, 'make_move', { roomCode: code, move: { type: 'guess', code: [0, 0, 0, 0] } });
    await sleep(50);
    for (const p of guestPayloads) expect(p).not.toContain('[5,0,5,1]');
    const v = (await emitOk<RoomSnapshot>(guest, 'request_game_state', { roomCode: code })).game as MastermindView;
    expect(v.secret).toBeNull();
    expect(v.guesses[0]).toMatchObject({ exact: 1, partial: 0 });
  });

  it('notifies on disconnect, preserves the match and lets the player reconnect with their token', async () => {
    const { host, guest, code, guestToken } = await setupMatch(t, 'tic-tac-toe');
    await emitOk(host, 'make_move', { roomCode: code, move: { cell: 4 } });
    const dropped = waitFor<{ player: number; snapshot: RoomSnapshot }>(host, 'player_disconnected');
    guest.disconnect();
    const d = await dropped;
    expect(d.player).toBe(1);
    expect(d.snapshot.players[1]!.connected).toBe(false);

    const back = waitFor<{ player: number }>(host, 'player_connected');
    const guest2 = await t.connect();
    const rejoined = await emitOk<JoinData>(guest2, 'join_room', { roomCode: code, token: guestToken });
    expect(rejoined.session.playerIndex).toBe(1);
    expect((rejoined.snapshot.game as TicTacToeState).board[4]).toBe(0);
    expect((await back).player).toBe(1);
    await emitOk(guest2, 'make_move', { roomCode: code, move: { cell: 0 } });
  });

  it('does not let a stolen-looking token take an occupied seat', async () => {
    const { code } = await setupMatch(t, 'nim');
    const thief = await t.connect();
    expect(await emit(thief, 'join_room', { roomCode: code, token: 'a'.repeat(43) })).toMatchObject({ ok: false, error: { code: 'ROOM_FULL' } });
  });

  it('restarts and changes games (host only), with rematch requests from Player 2', async () => {
    const { host, guest, code } = await setupMatch(t, 'nim');
    expect(await emit(guest, 'restart_game', { roomCode: code })).toMatchObject({ ok: false, error: { code: 'NOT_HOST' } });
    const restarted = waitFor<RoomSnapshot>(guest, 'game_restarted');
    await emitOk(host, 'restart_game', { roomCode: code });
    expect((await restarted).matchNumber).toBe(2);
    expect(await emit(guest, 'change_game', { roomCode: code, gameType: 'sos' })).toMatchObject({ ok: false, error: { code: 'NOT_HOST' } });
    const changed = waitFor<RoomSnapshot>(guest, 'game_restarted');
    await emitOk(host, 'change_game', { roomCode: code, gameType: 'sos', options: { size: 'small' } });
    const snap = await changed;
    expect(snap.gameType).toBe('sos');
    expect((snap.game as { size: number }).size).toBe(5);
  });

  it('closes the room for everyone when the host leaves', async () => {
    const { host, guest, code } = await setupMatch(t, 'nim');
    const closed = waitFor<{ reason: string }>(guest, 'room_closed');
    await emitOk(host, 'leave_room', { roomCode: code });
    expect((await closed).reason).toMatch(/closed/);
    expect((await fetch(`${t.url}/api/rooms/${code}`)).status).toBe(404);
  });

  it('rate limits floods of events', async () => {
    const s = await t.connect();
    const results = await Promise.all(Array.from({ length: 60 }, () => emit(s, 'request_game_state', { roomCode: 'ABCDEF' })));
    expect(results.some((r) => !r.ok && r.error.code === 'RATE_LIMITED')).toBe(true);
  });

  it('delivers chat to both players, sanitises it and keeps it across reconnects', async () => {
    const { host, guest, code, guestToken } = await setupMatch(t, 'tic-tac-toe');
    const atGuest = waitFor<ChatMessage>(guest, 'chat_message');
    const atHost = waitFor<ChatMessage>(host, 'chat_message');
    const sent = await emitOk<ChatMessage>(host, 'send_chat', { roomCode: code, text: '  Good   luck!\u202E 🎉  ' });
    expect(sent).toMatchObject({ player: 0, name: 'Alex', text: 'Good luck! 🎉' });
    expect((await atGuest).id).toBe(sent.id);
    expect((await atHost).id).toBe(sent.id);
    expect(await emit(guest, 'send_chat', { roomCode: code, text: '   ' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    expect(await emit(guest, 'send_chat', { roomCode: code, text: 'x'.repeat(301) })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    // Reconnect: history comes back with the snapshot.
    guest.disconnect();
    const again = await t.connect();
    const rejoined = await emitOk<JoinData>(again, 'join_room', { roomCode: code, token: guestToken });
    expect(rejoined.snapshot.chat.map((m) => m.text)).toEqual(['Good luck! 🎉']);
  });

  it('does not let outsiders chat, rate limits spam, and never makes moves stale', async () => {
    const { host, guest, code } = await setupMatch(t, 'tic-tac-toe');
    const outsider = await t.connect();
    expect(await emit(outsider, 'send_chat', { roomCode: code, text: 'hi' })).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
    const before = await emitOk<RoomSnapshot>(host, 'request_game_state', { roomCode: code });
    await emitOk(guest, 'send_chat', { roomCode: code, text: 'your move' });
    // The host's move still carries the version it saw before the chat message.
    await emitOk(host, 'make_move', { roomCode: code, move: { cell: 4 }, version: before.version });
    const burst = await Promise.all(Array.from({ length: 8 }, (_, i) => emit(guest, 'send_chat', { roomCode: code, text: `spam ${i}` })));
    expect(burst.some((r) => !r.ok && r.error.code === 'RATE_LIMITED')).toBe(true);
  });
});
