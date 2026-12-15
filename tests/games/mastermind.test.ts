import { describe, expect, it } from 'vitest';
import { mastermind, MM_MAX_ATTEMPTS, scoreGuess } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Mastermind rules', () => {
  it('scores guesses with exact and partial matches', () => {
    expect(scoreGuess([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ exact: 4, partial: 0 });
    expect(scoreGuess([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ exact: 0, partial: 4 });
    expect(scoreGuess([0, 0, 1, 1], [0, 1, 0, 2])).toEqual({ exact: 1, partial: 2 });
    expect(scoreGuess([0, 0, 0, 1], [0, 0, 0, 0])).toEqual({ exact: 3, partial: 0 });
    expect(scoreGuess([4, 4, 5, 5], [0, 1, 2, 3])).toEqual({ exact: 0, partial: 0 });
  });

  it('the starter is the codemaker and only they can set the secret', () => {
    const s = mastermind.create({}, 1);
    expect(s.codemaker).toBe(1);
    expect(s.codebreaker).toBe(0);
    expect(tryMove('mastermind', s, 0, { type: 'secret', code: [0, 1, 2, 3] }).ok).toBe(false);
    expect(tryMove('mastermind', s, 1, { type: 'guess', code: [0, 1, 2, 3] }).ok).toBe(false);
    expect(tryMove('mastermind', s, 1, { type: 'secret', code: [0, 1, 2] }).ok).toBe(false);
    expect(tryMove('mastermind', s, 1, { type: 'secret', code: [0, 1, 2, 6] }).ok).toBe(false);
  });

  it('keeps the secret hidden from the codebreaker until the match ends', () => {
    let s = play('mastermind', mastermind.create({}, 0), [[0, { type: 'secret', code: [5, 4, 3, 2] }]]);
    const breakerView = mastermind.view(s, 1);
    expect(breakerView.secret).toBeNull();
    expect(breakerView.secretSet).toBe(true);
    expect(JSON.stringify(breakerView)).not.toContain('[5,4,3,2]');
    expect(mastermind.view(s, 0).secret).toEqual([5, 4, 3, 2]);
    s = play('mastermind', s, [[1, { type: 'guess', code: [5, 4, 3, 2] }]]);
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(1);
    expect(mastermind.view(s, 1).secret).toEqual([5, 4, 3, 2]);
  });

  it('the codemaker wins when the attempts run out', () => {
    let s = play('mastermind', mastermind.create({}, 0), [[0, { type: 'secret', code: [1, 1, 1, 1] }]]);
    for (let i = 0; i < MM_MAX_ATTEMPTS; i++) s = play('mastermind', s, [[1, { type: 'guess', code: [0, 0, 0, 0] }]]);
    expect(s.guesses).toHaveLength(MM_MAX_ATTEMPTS);
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
    expect(tryMove('mastermind', s, 1, { type: 'guess', code: [1, 1, 1, 1] }).ok).toBe(false);
  });
});
