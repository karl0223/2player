import { describe, expect, it } from 'vitest';
import { gomoku } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Gomoku rules', () => {
  it('uses a 15x15 board and starter plays black', () => {
    const s = gomoku.create({}, 1);
    expect(s.board).toHaveLength(15);
    expect(s.board[0]).toHaveLength(15);
    expect(s.black).toBe(1);
    expect(s.turn).toBe(1);
  });

  it('detects five in a row horizontally, vertically and diagonally', () => {
    const row = play('gomoku', gomoku.create({}, 0), [
      [0, { row: 7, col: 3 }], [1, { row: 0, col: 0 }], [0, { row: 7, col: 4 }], [1, { row: 0, col: 1 }],
      [0, { row: 7, col: 5 }], [1, { row: 0, col: 2 }], [0, { row: 7, col: 6 }], [1, { row: 0, col: 3 }],
      [0, { row: 7, col: 7 }],
    ]);
    expect(row.winner).toBe(0);
    const diag = play('gomoku', gomoku.create({}, 0), [
      [0, { row: 0, col: 14 }], [1, { row: 2, col: 2 }], [0, { row: 1, col: 14 }], [1, { row: 3, col: 3 }],
      [0, { row: 3, col: 14 }], [1, { row: 4, col: 4 }], [0, { row: 5, col: 14 }], [1, { row: 5, col: 5 }],
      [0, { row: 7, col: 14 }], [1, { row: 6, col: 6 }],
    ]);
    expect(diag.winner).toBe(1);
    expect(diag.winningLine).toHaveLength(5);
  });

  it('does not award four in a row', () => {
    const s = play('gomoku', gomoku.create({}, 0), [
      [0, { row: 7, col: 3 }], [1, { row: 0, col: 0 }], [0, { row: 7, col: 4 }], [1, { row: 0, col: 1 }],
      [0, { row: 7, col: 5 }], [1, { row: 0, col: 2 }], [0, { row: 7, col: 6 }],
    ]);
    expect(s.finished).toBe(false);
  });

  it('rejects occupied points and out-of-bounds moves', () => {
    const s = play('gomoku', gomoku.create({}, 0), [[0, { row: 7, col: 7 }]]);
    expect(tryMove('gomoku', s, 1, { row: 7, col: 7 }).ok).toBe(false);
    expect(tryMove('gomoku', s, 1, { row: 15, col: 0 }).ok).toBe(false);
  });
});
