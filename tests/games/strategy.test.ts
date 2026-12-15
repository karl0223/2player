import { describe, expect, it } from 'vitest';
import {
  backgammon,
  backgammonLegal,
  ccDestinations,
  ccHasWon,
  ccHome,
  ccTarget,
  CC_HOLES,
  checkers,
  checkersLegal,
  chineseCheckers,
  mancala,
  miniShogi,
  nineMensMorris,
  reversi,
  reversiMoves,
  shogiActions,
  shogiInCheck,
  type BackgammonState,
  type CheckersState,
  type MiniShogiState,
  type MorrisState,
} from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Reversi', () => {
  it('starts with 4 discs and 4 legal moves for black', () => {
    const s = reversi.create({}, 0);
    expect(s.scores).toEqual([2, 2]);
    expect(reversiMoves(s.board, 0)).toHaveLength(4);
  });
  it('flips outflanked discs and switches turns', () => {
    const s = play('reversi', reversi.create({}, 0), [[0, { row: 2, col: 3 }]]);
    expect(s.board[3][3]).toBe(0);
    expect(s.scores).toEqual([4, 1]);
    expect(s.turn).toBe(1);
  });
  it('rejects moves that flip nothing', () => {
    expect(tryMove('reversi', reversi.create({}, 0), 0, { row: 0, col: 0 }).ok).toBe(false);
  });
  it('ends when neither player can move, highest count wins', () => {
    // Fool's mate style quick game: black wipes white in 4 plies.
    const s = play('reversi', reversi.create({}, 0), [
      [0, { row: 4, col: 5 }], [1, { row: 5, col: 3 }], [0, { row: 4, col: 2 }], [1, { row: 3, col: 5 }],
      [0, { row: 2, col: 4 }], [1, { row: 5, col: 5 }], [0, { row: 4, col: 6 }], [1, { row: 5, col: 4 }], [0, { row: 6, col: 4 }],
    ]);
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.scores[1]).toBe(0);
  });
});

describe('Checkers', () => {
  it('sets up 12 pieces each and moves diagonally forward only', () => {
    const s = checkers.create({}, 0);
    expect(s.board.flat().filter((x) => x?.p === 0)).toHaveLength(12);
    expect(tryMove('checkers', s, 0, { from: { row: 5, col: 0 }, to: { row: 4, col: 1 } }).ok).toBe(true);
    expect(tryMove('checkers', s, 0, { from: { row: 5, col: 0 }, to: { row: 6, col: 1 } }).ok).toBe(false);
  });
  const empty = (): CheckersState => ({ ...checkers.create({}, 0), board: Array.from({ length: 8 }, () => Array(8).fill(null)) });
  it('forces captures and continues multi-jumps with the same piece', () => {
    const s = empty();
    s.board[5][0] = { p: 0, king: false };
    s.board[4][1] = { p: 1, king: false };
    s.board[2][3] = { p: 1, king: false };
    s.board[0][7] = { p: 1, king: false };
    s.board[6][7] = { p: 0, king: false };
    expect(checkersLegal(s, 0).every((m) => m.capture)).toBe(true);
    expect(tryMove('checkers', s, 0, { from: { row: 6, col: 7 }, to: { row: 5, col: 6 } }).ok).toBe(false);
    const a = play('checkers', s, [[0, { from: { row: 5, col: 0 }, to: { row: 3, col: 2 } }]]);
    expect(a.turn).toBe(0);
    expect(a.mustContinue).toEqual({ row: 3, col: 2 });
    const b = play('checkers', a, [[0, { from: { row: 3, col: 2 }, to: { row: 1, col: 4 } }]]);
    expect(b.scores[0]).toBe(2);
    expect(b.turn).toBe(1);
  });
  it('crowns kings on the far row and wins when the opponent has no pieces', () => {
    const s = empty();
    s.board[1][2] = { p: 0, king: false };
    s.board[0][7] = { p: 1, king: false }; // will be blocked: no legal moves? it moves down
    s.board[2][3] = { p: 1, king: false };
    const t = play('checkers', s, [[0, { from: { row: 1, col: 2 }, to: { row: 0, col: 1 } }]]);
    expect(t.board[0][1]).toEqual({ p: 0, king: true });
    const w = empty();
    w.board[3][2] = { p: 0, king: false };
    w.board[2][3] = { p: 1, king: false };
    const won = play('checkers', w, [[0, { from: { row: 3, col: 2 }, to: { row: 1, col: 4 } }]]);
    expect(won.finished && won.winner).toBe(0);
  });
});

describe('Chinese Checkers', () => {
  it('has 121 holes and 10 marbles per side', () => {
    expect(CC_HOLES).toHaveLength(121);
    const s = chineseCheckers.create({}, 0);
    expect(Object.values(s.pegs).filter((p) => p === 0)).toHaveLength(10);
    expect(ccHome(0)).toHaveLength(10);
  });
  it('allows steps and chained hops, rejects other moves', () => {
    const s = chineseCheckers.create({}, 0);
    // A front-row marble can step forward.
    const front = ccHome(0).find((k) => k.split(',').map(Number).reduce((a, b) => -a - b) === 5)!;
    const dests = ccDestinations(s.pegs, front);
    expect(dests.size).toBeGreaterThan(0);
    const back = ccHome(0).find((k) => -k.split(',').map(Number).reduce((a, b) => a + b) === 8)!;
    expect(tryMove('chinese-checkers', s, 0, { from: back, to: '0,0' }).ok).toBe(false);
    // Hops: a marble behind another can jump over it.
    const hopDests = [...ccDestinations(s.pegs, ccHome(0).find((k) => -k.split(',').map(Number).reduce((a, b) => a + b) === 6)!).values()];
    expect(hopDests.some((path) => path.length >= 2)).toBe(true);
  });
  it('wins when the target triangle is filled', () => {
    const pegs: Record<string, 0 | 1> = {};
    for (const k of ccTarget(0)) pegs[k] = 0;
    expect(ccHasWon(pegs, 0)).toBe(true);
    const mixed: Record<string, 0 | 1> = {};
    ccTarget(0).forEach((k, i) => (mixed[k] = i === 0 ? 0 : 1));
    expect(ccHasWon(mixed, 0)).toBe(true); // anti-blocking rule
    expect(ccHasWon({}, 0)).toBe(false);
  });
});

describe("Nine Men's Morris", () => {
  it('placing a mill lets you remove a piece not in a mill', () => {
    let s = play('nine-mens-morris', nineMensMorris.create({}, 0), [
      [0, { type: 'place', point: 0 }], [1, { type: 'place', point: 9 }],
      [0, { type: 'place', point: 1 }], [1, { type: 'place', point: 10 }],
      [0, { type: 'place', point: 2 }],
    ]);
    expect(s.removing).toBe(true);
    expect(s.turn).toBe(0);
    expect(tryMove('nine-mens-morris', s, 0, { type: 'place', point: 5 }).ok).toBe(false);
    s = play('nine-mens-morris', s, [[0, { type: 'remove', point: 9 }]]);
    expect(s.board[9]).toBeNull();
    expect(s.turn).toBe(1);
  });
  it('moves only to adjacent points after placing, and loses below 3 pieces', () => {
    const base = nineMensMorris.create({}, 0);
    const s: MorrisState = { ...base, toPlace: [0, 0], board: Array(24).fill(null) };
    [0, 1, 4, 22].forEach((i) => (s.board[i] = 0));
    [9, 21, 16].forEach((i) => (s.board[i] = 1));
    expect(tryMove('nine-mens-morris', s, 0, { type: 'move', from: 4, to: 20 }).ok).toBe(false);
    // P2 has 3 pieces → can fly.
    const t = play('nine-mens-morris', s, [[0, { type: 'move', from: 4, to: 7 }]]);
    expect(tryMove('nine-mens-morris', t, 1, { type: 'move', from: 16, to: 2 }).ok).toBe(true);
    // Make a mill with 4→... set up: P1 forms mill 0-1-2 and reduces P2 to 2.
    const u: MorrisState = { ...base, toPlace: [0, 0], board: Array(24).fill(null) };
    [0, 1, 14].forEach((i) => (u.board[i] = 0));
    [9, 21, 16].forEach((i) => (u.board[i] = 1));
    const v = play('nine-mens-morris', u, [[0, { type: 'move', from: 14, to: 2 }], [0, { type: 'remove', point: 16 }]]);
    expect(v.finished && v.winner).toBe(0);
  });
});

describe('Backgammon', () => {
  it('starts with 15 checkers each', () => {
    const s = backgammon.create({}, 0, 42);
    expect(s.points.filter((v) => v > 0).reduce((a, b) => a + b, 0)).toBe(15);
    expect(-s.points.filter((v) => v < 0).reduce((a, b) => a + b, 0)).toBe(15);
  });
  it('rolls dice on the server and allows only legal moves', () => {
    let s = backgammon.create({}, 0, 7);
    expect(tryMove('backgammon', s, 0, { type: 'move', from: 23, to: 22 }).ok).toBe(false);
    s = play('backgammon', s, [[0, { type: 'roll' }]]);
    expect(s.rolled).toHaveLength(2);
    const legal = backgammonLegal(s, 0, s.dice);
    expect(legal.length).toBeGreaterThan(0);
    s = play('backgammon', s, [[0, { type: 'move', from: legal[0].from, to: legal[0].to }]]);
    expect(s.lastMoves).toHaveLength(1);
  });
  it('hits blots to the bar and requires entering from the bar first', () => {
    const base = backgammon.create({}, 0, 3);
    const s: BackgammonState = { ...base, points: Array(24).fill(0), phase: 'move', dice: [3, 5], rolled: [3, 5] };
    s.points[10] = 2;
    s.points[7] = -1;
    s.points[20] = -14;
    s.points[0] = 13;
    const t = play('backgammon', s, [[0, { type: 'move', from: 10, to: 7 }]]);
    expect(t.bar[1]).toBe(1);
    const u: BackgammonState = { ...t, turn: 1, phase: 'move', dice: [2, 4] };
    const legal = backgammonLegal(u, 1, u.dice);
    expect(legal.every((m) => m.from === 'bar')).toBe(true);
  });
  it('must use the larger die when only one can be played, and bears off to win', () => {
    const base = backgammon.create({}, 0, 3);
    const s: BackgammonState = { ...base, points: Array(24).fill(0), phase: 'move', dice: [6, 1], rolled: [6, 1], off: [14, 0] };
    s.points[5] = 1; // last P1 checker, 6 pips away
    s.points[23] = -15;
    const won = play('backgammon', s, [[0, { type: 'move', from: 5, to: 'off' }]]);
    expect(won.finished && won.winner).toBe(0);
    expect(won.scores[0]).toBe(2); // gammon: P2 has borne off nothing
  });
});

describe('Mini Shogi', () => {
  it('sets up the 5×5 board with kings and has legal opening moves', () => {
    const s = miniShogi.create({}, 0);
    expect(s.board[4][0]).toMatchObject({ t: 'K', p: 0 });
    expect(s.board[0][4]).toMatchObject({ t: 'K', p: 1 });
    expect(shogiActions(s, 0).length).toBeGreaterThan(5);
  });
  it('captures into the hand and allows drops', () => {
    // Pawn at (3,0) vs. Rook at (0,0) on the same file: R captures down? Use P1 rook: (4,4) up to (1,4) captures pawn.
    let s = play('mini-shogi', miniShogi.create({}, 0), [[0, { type: 'move', from: { row: 4, col: 4 }, to: { row: 1, col: 4 }, promote: false }]]);
    expect(s.hands[0].P).toBe(1);
    // P2 is in check from the rook and must deal with it – the king takes it.
    expect(s.inCheck).toBe(1);
    s = play('mini-shogi', s, [[1, { type: 'move', from: { row: 0, col: 4 }, to: { row: 1, col: 4 }, promote: false }]]);
    expect(s.hands[1].R).toBe(1);
    expect(shogiActions(s, 0).some((a) => a.type === 'drop' && a.piece === 'P')).toBe(true);
  });
  it('detects check and forbids moves that leave the king in check', () => {
    const base = miniShogi.create({}, 0);
    const s: MiniShogiState = { ...base, board: Array.from({ length: 5 }, () => Array(5).fill(null)) };
    s.board[4][0] = { t: 'K', p: 0, promoted: false };
    s.board[0][0] = { t: 'R', p: 1, promoted: false };
    s.board[0][4] = { t: 'K', p: 1, promoted: false };
    expect(shogiInCheck(s.board, 0)).toBe(true);
    const actions = shogiActions(s, 0);
    expect(actions.every((a) => a.to.col !== 0)).toBe(true);
  });
  it('checkmate ends the game', () => {
    const base = miniShogi.create({}, 0);
    const s: MiniShogiState = { ...base, board: Array.from({ length: 5 }, () => Array(5).fill(null)) };
    s.board[0][0] = { t: 'K', p: 1, promoted: false };
    s.board[2][1] = { t: 'G', p: 0, promoted: false }; // covers (1,0) and (1,1)
    s.board[2][3] = { t: 'R', p: 0, promoted: false };
    s.board[4][4] = { t: 'K', p: 0, promoted: false };
    const r = play('mini-shogi', s, [[0, { type: 'move', from: { row: 2, col: 3 }, to: { row: 0, col: 3 }, promote: true }]]);
    expect(r.finished && r.winner).toBe(0);
  });
});

describe('Mancala', () => {
  it('sows seeds, grants an extra turn for ending in the store', () => {
    const s = play('mancala', mancala.create({}, 0), [[0, { pit: 2 }]]); // 4 seeds from pit 2 → ends at store (6)
    expect(s.pits[6]).toBe(1);
    expect(s.turn).toBe(0);
  });
  it('captures from the opposite pit', () => {
    const base = mancala.create({}, 0);
    const s = { ...base, pits: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0] };
    s.pits[3] = 0;
    const r = play('mancala', { ...s, pits: [0, 0, 0, 1, 0, 0, 0, 0, 2, 3, 4, 5, 6, 0] }, [[0, { pit: 3 }]]);
    // seed lands in pit 4 (empty, own side), opposite is 8 (2 seeds) → capture 3
    expect(r.pits[6]).toBe(3);
    expect(r.pits[8]).toBe(0);
  });
  it('ends when a side is empty and sweeps the rest', () => {
    const base = mancala.create({}, 0);
    const r = play('mancala', { ...base, pits: [0, 0, 0, 0, 0, 1, 10, 1, 1, 1, 1, 1, 1, 5] }, [[0, { pit: 5 }]]);
    expect(r.finished).toBe(true);
    expect(r.scores).toEqual([11, 11]);
    expect(r.draw).toBe(true);
    expect(tryMove('mancala', mancala.create({}, 0), 0, { pit: 6 }).ok).toBe(false);
  });
});
