import { describe, expect, it } from 'vitest';
import { legalMoves, paperSoccer, PS_HEIGHT, type PaperSoccerState } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

const at = (s: PaperSoccerState, x: number, y: number): PaperSoccerState => ({ ...s, ball: { x, y } });

describe('Paper Soccer rules', () => {
  it('starts at the centre with 8 legal moves', () => {
    const s = paperSoccer.create({}, 0);
    expect(s.ball).toEqual({ x: 4, y: 5 });
    expect(legalMoves(s)).toHaveLength(8);
  });

  it('switches turns on a fresh point and bounces on a visited point', () => {
    let s = play('paper-soccer', paperSoccer.create({}, 0), [[0, { x: 4, y: 4 }]]);
    expect(s.turn).toBe(1);
    s = play('paper-soccer', s, [[1, { x: 5, y: 5 }]]);
    expect(s.turn).toBe(0);
    // Moving back to the centre (visited) bounces.
    s = play('paper-soccer', s, [[0, { x: 4, y: 5 }]]);
    expect(s.turn).toBe(0);
  });

  it('cannot reuse a line or jump more than one point', () => {
    const s = play('paper-soccer', paperSoccer.create({}, 0), [[0, { x: 4, y: 4 }]]);
    expect(tryMove('paper-soccer', s, 1, { x: 4, y: 5 }).ok).toBe(false); // same edge back
    expect(tryMove('paper-soccer', s, 1, { x: 4, y: 2 }).ok).toBe(false);
  });

  it('cannot move along the border and bounces off it', () => {
    const s = at(paperSoccer.create({}, 0), 1, 3);
    const touched = play('paper-soccer', s, [[0, { x: 0, y: 3 }]]);
    expect(touched.turn).toBe(0); // bounce off the side line
    expect(tryMove('paper-soccer', touched, 0, { x: 0, y: 2 }).ok).toBe(false); // along the border
    expect(tryMove('paper-soccer', touched, 0, { x: 0, y: 4 }).ok).toBe(false);
  });

  it('scores in the top goal for Player 1 and the bottom goal for Player 2 (including own goals)', () => {
    const top = play('paper-soccer', at(paperSoccer.create({}, 0), 4, 0), [[0, { x: 4, y: -1 }]]);
    expect(top.finished && top.winner).toBe(0);
    const own = play('paper-soccer', at(paperSoccer.create({}, 1), 4, 0), [[1, { x: 3, y: -1 }]]);
    expect(own.winner).toBe(0);
    const bottom = play('paper-soccer', at(paperSoccer.create({}, 1), 5, PS_HEIGHT), [[1, { x: 4, y: PS_HEIGHT + 1 }]]);
    expect(bottom.winner).toBe(1);
  });

  it('only allows shots into the goal from the goal mouth', () => {
    const s = at(paperSoccer.create({}, 0), 2, 0);
    expect(tryMove('paper-soccer', s, 0, { x: 3, y: -1 }).ok).toBe(false);
    const post = at(paperSoccer.create({}, 0), 3, 0);
    expect(tryMove('paper-soccer', post, 0, { x: 3, y: -1 }).ok).toBe(false); // along the post
    expect(tryMove('paper-soccer', post, 0, { x: 4, y: -1 }).ok).toBe(true);
  });

  it('declares the stuck player the loser', () => {
    const base = paperSoccer.create({}, 0);
    // Ball at corner-adjacent (1,0) with every exit except (0,1)... build: ball at (0,1) whose exits are all used except to (0,0)? (0,0)-(0,1) is a border edge.
    // Exits from (0,1): (1,0)? diag – free unless used; (1,1),(1,2),(0,0)/(0,2) border. Use all three.
    const s: PaperSoccerState = {
      ...base,
      ball: { x: 1, y: 2 },
      edges: [
        { from: { x: 0, y: 1 }, to: { x: 1, y: 0 }, player: 0 },
        { from: { x: 0, y: 1 }, to: { x: 1, y: 1 }, player: 0 },
      ],
      visited: ['0,1', '1,0', '1,1'],
      turn: 0,
    };
    // P1 kicks (1,2) -> (0,1): visited → bounce, but no exits remain → P1 is stuck and loses.
    const r = play('paper-soccer', s, [[0, { x: 0, y: 1 }]]);
    expect(r.finished).toBe(true);
    expect(r.stuck).toBe(true);
    expect(r.winner).toBe(1);
  });
});
