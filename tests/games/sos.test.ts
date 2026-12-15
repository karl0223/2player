import { describe, expect, it } from 'vitest';
import { sos } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('SOS rules', () => {
  it('scores a horizontal SOS and grants another turn', () => {
    const s = play('sos', sos.create({ size: 'small' }, 0), [
      [0, { row: 0, col: 0, letter: 'S' }],
      [1, { row: 0, col: 2, letter: 'S' }],
      [0, { row: 0, col: 1, letter: 'O' }],
    ]);
    expect(s.scores).toEqual([1, 0]);
    expect(s.turn).toBe(0);
    expect(s.lines).toHaveLength(1);
  });

  it('detects vertical and diagonal SOS and multiple at once', () => {
    const s = play('sos', sos.create({ size: 'small' }, 0), [
      [0, { row: 0, col: 0, letter: 'S' }], [1, { row: 2, col: 2, letter: 'S' }], // diagonal ends
      [0, { row: 0, col: 2, letter: 'S' }], [1, { row: 2, col: 0, letter: 'S' }], // anti-diagonal ends
      [0, { row: 1, col: 1, letter: 'O' }], // completes both diagonals
    ]);
    expect(s.scores[0]).toBe(2);
    const v = play('sos', sos.create({ size: 'small' }, 0), [
      [0, { row: 1, col: 4, letter: 'O' }], [1, { row: 0, col: 4, letter: 'S' }], [0, { row: 3, col: 3, letter: 'O' }],
      [1, { row: 2, col: 4, letter: 'S' }],
    ]);
    expect(v.scores[1]).toBe(1);
  });

  it('placing S at the end of S-O scores', () => {
    const s = play('sos', sos.create({ size: 'small' }, 0), [[0, { row: 4, col: 0, letter: 'S' }], [1, { row: 4, col: 1, letter: 'O' }], [0, { row: 4, col: 2, letter: 'S' }]]);
    expect(s.scores[0]).toBe(1);
  });

  it('switches turn when no SOS is made and rejects filled cells', () => {
    const s = play('sos', sos.create({ size: 'small' }, 0), [[0, { row: 0, col: 0, letter: 'O' }]]);
    expect(s.turn).toBe(1);
    expect(tryMove('sos', s, 1, { row: 0, col: 0, letter: 'S' }).ok).toBe(false);
    expect(tryMove('sos', s, 1, { row: 0, col: 1, letter: 'X' }).ok).toBe(false);
    expect(tryMove('sos', s, 1, { row: 5, col: 0, letter: 'S' }).ok).toBe(false); // 5x5 board
  });

  it('finishes on a full board (draw when scores tie)', () => {
    let s = sos.create({ size: 'small' }, 0);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) s = play('sos', s, [[s.turn!, { row: r, col: c, letter: 'O' }]]);
    expect(s.finished).toBe(true);
    expect(s.draw).toBe(true);
  });
});
