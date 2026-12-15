import { describe, expect, it } from 'vitest';
import { rockPaperScissors, rpsWinner, type RpsState } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Rock Paper Scissors rules', () => {
  it('resolves winners', () => {
    expect(rpsWinner('rock', 'scissors')).toBe(0);
    expect(rpsWinner('rock', 'paper')).toBe(1);
    expect(rpsWinner('paper', 'paper')).toBeNull();
  });

  it('supports best of 3, 5 and 10', () => {
    expect(rockPaperScissors.create({ bestOf: 3 }, 0).target).toBe(2);
    expect(rockPaperScissors.create({ bestOf: 5 }, 0).target).toBe(3);
    expect(rockPaperScissors.create({ bestOf: 10 }, 0).target).toBe(6);
  });

  it('both players choose simultaneously in any order; reveal only when both have chosen', () => {
    let s = rockPaperScissors.create({ bestOf: 3 }, 0);
    s = play('rock-paper-scissors', s, [[1, { choice: 'paper' }]]);
    expect(s.rounds).toHaveLength(0);
    const v0 = rockPaperScissors.view(s, 0);
    expect(v0.chosen).toEqual([false, true]);
    expect(v0.myChoice).toBeNull();
    expect(JSON.stringify(v0)).not.toContain('paper');
    expect(rockPaperScissors.view(s, 1).myChoice).toBe('paper');
    expect(tryMove('rock-paper-scissors', s, 1, { choice: 'rock' }).ok).toBe(false); // already locked in
    s = play('rock-paper-scissors', s, [[0, { choice: 'scissors' }]]);
    expect(s.rounds[0]).toEqual({ choices: ['scissors', 'paper'], winner: 0 });
    expect(s.pending).toEqual([null, null]);
  });

  it('draws do not count and the first to the target wins', () => {
    let s: RpsState = rockPaperScissors.create({ bestOf: 3 }, 0);
    s = play('rock-paper-scissors', s, [[0, { choice: 'rock' }], [1, { choice: 'rock' }]]);
    expect(s.scores).toEqual([0, 0]);
    s = play('rock-paper-scissors', s, [[0, { choice: 'rock' }], [1, { choice: 'paper' }], [0, { choice: 'rock' }], [1, { choice: 'paper' }]]);
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(1);
    expect(tryMove('rock-paper-scissors', s, 0, { choice: 'rock' }).ok).toBe(false);
  });

  it('rejects unknown choices', () => {
    expect(tryMove('rock-paper-scissors', rockPaperScissors.create({}, 0), 0, { choice: 'lizard' }).ok).toBe(false);
  });
});
