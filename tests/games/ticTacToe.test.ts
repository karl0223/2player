import { describe, expect, it } from 'vitest';
import { ticTacToe } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Tic-Tac-Toe rules', () => {
  const start = () => ticTacToe.create({}, 0);

  it('alternates turns and detects a row win', () => {
    const s = play('tic-tac-toe', start(), [[0, { cell: 0 }], [1, { cell: 3 }], [0, { cell: 1 }], [1, { cell: 4 }], [0, { cell: 2 }]]);
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.winningLine).toEqual([0, 1, 2]);
  });

  it('detects diagonal wins for O', () => {
    const s = play('tic-tac-toe', start(), [[0, { cell: 1 }], [1, { cell: 0 }], [0, { cell: 2 }], [1, { cell: 4 }], [0, { cell: 3 }], [1, { cell: 8 }]]);
    expect(s.winner).toBe(1);
  });

  it('detects a draw', () => {
    // X O X / X O O / O X X
    const s = play('tic-tac-toe', start(), [
      [0, { cell: 0 }], [1, { cell: 1 }], [0, { cell: 2 }], [1, { cell: 4 }], [0, { cell: 3 }],
      [1, { cell: 5 }], [0, { cell: 7 }], [1, { cell: 6 }], [0, { cell: 8 }],
    ]);
    expect(s.finished).toBe(true);
    expect(s.draw).toBe(true);
    expect(s.winner).toBeNull();
  });

  it('rejects occupied squares, wrong turns, out-of-range cells and moves after the end', () => {
    const s = play('tic-tac-toe', start(), [[0, { cell: 4 }]]);
    expect(tryMove('tic-tac-toe', s, 1, { cell: 4 }).ok).toBe(false);
    expect(tryMove('tic-tac-toe', s, 0, { cell: 0 }).ok).toBe(false);
    expect(tryMove('tic-tac-toe', s, 1, { cell: 9 }).ok).toBe(false);
    expect(tryMove('tic-tac-toe', s, 1, { cell: 1, extra: true }).ok).toBe(false);
    const won = play('tic-tac-toe', start(), [[0, { cell: 0 }], [1, { cell: 3 }], [0, { cell: 1 }], [1, { cell: 4 }], [0, { cell: 2 }]]);
    expect(tryMove('tic-tac-toe', won, 1, { cell: 8 }).ok).toBe(false);
  });

  it('never mutates the previous state', () => {
    const s = start();
    play('tic-tac-toe', s, [[0, { cell: 0 }]]);
    expect(s.board[0]).toBeNull();
  });

  it('lets the starter alternate', () => {
    expect(ticTacToe.create({}, 1).turn).toBe(1);
  });
});
