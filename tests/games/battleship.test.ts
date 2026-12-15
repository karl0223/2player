import { describe, expect, it } from 'vitest';
import { battleship, FLEET, randomFleet, validateFleet, type BattleshipState, type PlacedShip } from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

/** Ships stacked in rows 0-4, starting at column 0. */
const fleetA: PlacedShip[] = FLEET.map((f, i) => ({ id: f.id, row: i, col: 0, orientation: 'h' }));
const fleetB: PlacedShip[] = FLEET.map((f, i) => ({ id: f.id, row: 9 - i, col: 5, orientation: 'h' }));

const deployed = () =>
  play('battleship', battleship.create({}, 0), [
    [0, { type: 'place', ships: fleetA }],
    [1, { type: 'place', ships: fleetB }],
  ]) as BattleshipState;

describe('Battleship rules', () => {
  it('validates fleets', () => {
    expect(validateFleet(fleetA)).toBeNull();
    expect(validateFleet(fleetA.slice(1))).not.toBeNull();
    expect(validateFleet([...fleetA.slice(0, 4), { ...fleetA[4], row: 0 }])).toMatch(/overlap/);
    expect(validateFleet([...fleetA.slice(0, 4), { ...fleetA[4], col: 9 }])).toMatch(/inside/);
    expect(validateFleet([...fleetA.slice(0, 4), { ...fleetA[3], row: 8 }])).toMatch(/exactly once/);
    for (let i = 0; i < 50; i++) expect(validateFleet(randomFleet())).toBeNull();
  });

  it('starts the battle only after both players deploy', () => {
    const one = play('battleship', battleship.create({}, 0), [[0, { type: 'place', ships: fleetA }]]);
    expect(one.phase).toBe('placement');
    expect(tryMove('battleship', one, 0, { type: 'fire', row: 0, col: 0 }).ok).toBe(false);
    expect(tryMove('battleship', one, 0, { type: 'place', ships: fleetA }).ok).toBe(false); // already deployed
    const both = deployed();
    expect(both.phase).toBe('battle');
    expect(both.turn).toBe(0);
  });

  it('reports hits, misses and sinks, and alternates turns', () => {
    let s = deployed();
    s = play('battleship', s, [[0, { type: 'fire', row: 9, col: 5 }]]); // hits P2 carrier
    expect(s.lastShot).toMatchObject({ hit: true, by: 0 });
    expect(s.turn).toBe(1);
    s = play('battleship', s, [[1, { type: 'fire', row: 9, col: 9 }]]); // miss
    expect(s.lastShot?.hit).toBe(false);
    expect(tryMove('battleship', s, 0, { type: 'fire', row: 9, col: 5 }).ok).toBe(false); // duplicate shot
    // Sink P2's destroyer at (5,5),(5,6)
    s = play('battleship', s, [[0, { type: 'fire', row: 5, col: 5 }], [1, { type: 'fire', row: 8, col: 8 }], [0, { type: 'fire', row: 5, col: 6 }]]);
    expect(s.lastShot?.sunk).toBe('destroyer');
    expect(s.scores[0]).toBe(1);
  });

  it('declares the winner when every ship is sunk', () => {
    let s = deployed();
    const targets = fleetB.flatMap((ship) => Array.from({ length: FLEET.find((f) => f.id === ship.id)!.length }, (_, i) => ({ row: ship.row, col: ship.col + i })));
    let miss = 0;
    for (const t of targets) {
      if (s.finished) break;
      s = play('battleship', s, [[0, { type: 'fire', ...t }]]);
      if (!s.finished) { s = play('battleship', s, [[1, { type: 'fire', row: 5 + Math.floor(miss / 10), col: miss % 10 }]]); miss++; }
    }
    expect(s.finished).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.scores[0]).toBe(5);
  });

  it('never reveals the opponent fleet in a player view until the end', () => {
    let s = deployed();
    s = play('battleship', s, [[0, { type: 'fire', row: 5, col: 5 }]]);
    const v = battleship.view(s, 0);
    expect(v.boards[0].ships).toHaveLength(5);
    expect(v.boards[1].ships).toBeNull();
    expect(JSON.stringify(v)).not.toContain('"orientation"'.repeat(1) + ':"h","row":9'); // sanity
    // Only shot results are visible for the opponent board.
    expect(v.boards[1].shots).toEqual([{ row: 5, col: 5, hit: true }]);
    expect(v.boards[1].sunkShips).toEqual([]);
    const v2 = battleship.view(s, 1);
    expect(v2.boards[0].ships).toBeNull();
    expect(JSON.stringify(v2)).not.toMatch(/"col":0,"orientation"/);
  });
});
