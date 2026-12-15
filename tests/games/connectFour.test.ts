import { describe, expect, it } from 'vitest';
import { connectFour } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

const drops = (cols: number[]) => cols.map((c, i) => [(i % 2) as 0 | 1, { column: c }] as [0 | 1, unknown]);

describe('Connect 4 rules', () => {
  it('stacks discs from the bottom', () => {
    const s = play('connect-four', connectFour.create({}, 0), drops([3, 3]));
    expect(s.board[5][3]).toBe(0);
    expect(s.board[4][3]).toBe(1);
  });

  it('detects horizontal, vertical and diagonal wins', () => {
    expect(play('connect-four', connectFour.create({}, 0), drops([0, 0, 1, 1, 2, 2, 3])).winner).toBe(0);
    expect(play('connect-four', connectFour.create({}, 0), drops([0, 1, 0, 1, 0, 1, 0])).winner).toBe(0);
    // Diagonal "/" for P1: (5,0) (4,1) (3,2) (2,3)
    const diag = play('connect-four', connectFour.create({}, 0), drops([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]));
    expect(diag.winner).toBe(0);
    expect(diag.winningLine).toHaveLength(4);
  });

  it('rejects full columns and invalid columns', () => {
    const s = play('connect-four', connectFour.create({}, 0), drops([0, 0, 0, 0, 0, 0]));
    expect(tryMove('connect-four', s, 0, { column: 0 }).ok).toBe(false);
    expect(tryMove('connect-four', s, 0, { column: 7 }).ok).toBe(false);
    expect(tryMove('connect-four', s, 1, { column: 1 }).ok).toBe(false); // not P2's turn
  });

  it('declares a draw when the board fills with no winner', () => {
    // Column pattern that fills the board without four in a row.
    const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
    const s = play('connect-four', connectFour.create({}, 0), drops(order));
    expect(s.finished).toBe(true);
    expect(s.draw).toBe(true);
  });
});
