import { describe, expect, it } from 'vitest';
import { nim } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Nim rules', () => {
  it('starts with three piles', () => {
    expect(nim.create({}, 0).piles).toEqual([3, 5, 7]);
  });

  it('removes objects and switches turns', () => {
    const s = play('nim', nim.create({}, 0), [[0, { pile: 2, count: 4 }]]);
    expect(s.piles).toEqual([3, 5, 3]);
    expect(s.turn).toBe(1);
  });

  it('rejects taking more than available, zero, or from empty piles', () => {
    const s = play('nim', nim.create({}, 0), [[0, { pile: 0, count: 3 }]]);
    expect(tryMove('nim', s, 1, { pile: 0, count: 1 }).ok).toBe(false);
    expect(tryMove('nim', s, 1, { pile: 1, count: 6 }).ok).toBe(false);
    expect(tryMove('nim', s, 1, { pile: 1, count: 0 }).ok).toBe(false);
    expect(tryMove('nim', s, 1, { pile: 3, count: 1 }).ok).toBe(false);
  });

  it('the player who takes the last object wins', () => {
    const s = play('nim', nim.create({}, 0), [[0, { pile: 0, count: 3 }], [1, { pile: 1, count: 5 }], [0, { pile: 2, count: 7 }]]);
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
  });
});
