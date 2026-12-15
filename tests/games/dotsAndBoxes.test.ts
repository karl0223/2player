import { describe, expect, it } from 'vitest';
import { dotsAndBoxes } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Dots and Boxes rules', () => {
  it('supports size presets', () => {
    expect(dotsAndBoxes.create({ size: 'small' }, 0).size).toBe(3);
    expect(dotsAndBoxes.create({}, 0).size).toBe(4);
    expect(dotsAndBoxes.create({ size: 'large' }, 0).size).toBe(6);
  });

  it('completing a box scores and grants another turn', () => {
    const s = play('dots-and-boxes', dotsAndBoxes.create({ size: 'small' }, 0), [
      [0, { orientation: 'h', row: 0, col: 0 }],
      [1, { orientation: 'h', row: 1, col: 0 }],
      [0, { orientation: 'v', row: 0, col: 0 }],
      [1, { orientation: 'v', row: 0, col: 1 }], // closes box (0,0)
    ]);
    expect(s.boxes[0][0]).toBe(1);
    expect(s.scores).toEqual([0, 1]);
    expect(s.turn).toBe(1);
  });

  it('a single line can complete two boxes', () => {
    const s = play('dots-and-boxes', dotsAndBoxes.create({ size: 'small' }, 0), [
      [0, { orientation: 'h', row: 0, col: 0 }], [1, { orientation: 'h', row: 1, col: 0 }], [0, { orientation: 'v', row: 0, col: 0 }],
      [1, { orientation: 'h', row: 0, col: 1 }], [0, { orientation: 'h', row: 1, col: 1 }], [1, { orientation: 'v', row: 0, col: 2 }],
      [0, { orientation: 'v', row: 0, col: 1 }], // middle line closes both boxes
    ]);
    expect(s.scores[0]).toBe(2);
    expect(s.turn).toBe(0);
  });

  it('rejects duplicate and out-of-bounds lines', () => {
    const s = play('dots-and-boxes', dotsAndBoxes.create({ size: 'small' }, 0), [[0, { orientation: 'h', row: 0, col: 0 }]]);
    expect(tryMove('dots-and-boxes', s, 1, { orientation: 'h', row: 0, col: 0 }).ok).toBe(false);
    expect(tryMove('dots-and-boxes', s, 1, { orientation: 'h', row: 0, col: 3 }).ok).toBe(false);
    expect(tryMove('dots-and-boxes', s, 1, { orientation: 'v', row: 3, col: 0 }).ok).toBe(false);
  });

  it('ends when every box is claimed and the higher score wins', () => {
    let s = dotsAndBoxes.create({ size: 'small' }, 0);
    // Draw every line in order; whoever's turn it is draws the next line.
    const lines: { orientation: 'h' | 'v'; row: number; col: number }[] = [];
    for (let r = 0; r <= 3; r++) for (let c = 0; c < 3; c++) lines.push({ orientation: 'h', row: r, col: c });
    for (let r = 0; r < 3; r++) for (let c = 0; c <= 3; c++) lines.push({ orientation: 'v', row: r, col: c });
    for (const l of lines) s = play('dots-and-boxes', s, [[s.turn!, l]]);
    expect(s.finished).toBe(true);
    expect(s.scores[0] + s.scores[1]).toBe(9);
    expect(s.winner).toBe(s.scores[0] > s.scores[1] ? 0 : 1);
  });
});
