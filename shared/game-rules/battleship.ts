import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, type GameModule } from './common';

export const BS_SIZE = 10;

export const FLEET = [
  { id: 'carrier', name: 'Carrier', length: 5 },
  { id: 'battleship', name: 'Battleship', length: 4 },
  { id: 'cruiser', name: 'Cruiser', length: 3 },
  { id: 'submarine', name: 'Submarine', length: 3 },
  { id: 'destroyer', name: 'Destroyer', length: 2 },
] as const;

export type ShipId = (typeof FLEET)[number]['id'];
export type Orientation = 'h' | 'v';

export interface PlacedShip {
  id: ShipId;
  row: number;
  col: number;
  orientation: Orientation;
}

export interface Shot {
  row: number;
  col: number;
  hit: boolean;
  /** Set when this shot sank a ship. */
  sunk?: ShipId;
}

interface PrivateBoard {
  ships: PlacedShip[] | null;
  /** Shots fired *at* this board. */
  shots: Shot[];
}

export interface BattleshipState extends BaseGameState {
  phase: 'placement' | 'battle';
  boards: [PrivateBoard, PrivateBoard];
  lastShot: (Shot & { by: PlayerIndex }) | null;
}

/** What one player is allowed to know about a board. */
export interface BattleshipBoardView {
  placed: boolean;
  /** Ship positions. Only present for your own board – or every board once the match is over. */
  ships: PlacedShip[] | null;
  shots: Shot[];
  /** Ships that have been sunk on this board (safe to reveal). */
  sunkShips: PlacedShip[];
}

export interface BattleshipView extends BaseGameState {
  phase: 'placement' | 'battle';
  boards: [BattleshipBoardView, BattleshipBoardView];
  lastShot: (Shot & { by: PlayerIndex }) | null;
}

export type BattleshipMove =
  | { type: 'place'; ships: PlacedShip[] }
  | { type: 'fire'; row: number; col: number };

export const shipLength = (id: ShipId) => FLEET.find((s) => s.id === id)!.length;

export function shipCells(ship: PlacedShip): { row: number; col: number }[] {
  return Array.from({ length: shipLength(ship.id) }, (_, i) => ({
    row: ship.row + (ship.orientation === 'v' ? i : 0),
    col: ship.col + (ship.orientation === 'h' ? i : 0),
  }));
}

/** Returns an error string, or null when the fleet placement is valid. */
export function validateFleet(ships: PlacedShip[]): string | null {
  if (ships.length !== FLEET.length) return `Place all ${FLEET.length} ships.`;
  const ids = new Set(ships.map((s) => s.id));
  if (ids.size !== FLEET.length || FLEET.some((f) => !ids.has(f.id))) return 'Each ship must be placed exactly once.';
  const occupied = new Set<string>();
  for (const ship of ships) {
    for (const { row, col } of shipCells(ship)) {
      if (row < 0 || col < 0 || row >= BS_SIZE || col >= BS_SIZE) return 'Ships must stay inside the grid.';
      const k = `${row},${col}`;
      if (occupied.has(k)) return 'Ships cannot overlap.';
      occupied.add(k);
    }
  }
  return null;
}

/** Random valid fleet – used by the "Randomize" button. */
export function randomFleet(random: () => number = Math.random): PlacedShip[] {
  for (;;) {
    const ships: PlacedShip[] = [];
    let okFleet = true;
    for (const f of FLEET) {
      let placed = false;
      for (let attempt = 0; attempt < 200 && !placed; attempt++) {
        const orientation: Orientation = random() < 0.5 ? 'h' : 'v';
        const maxRow = orientation === 'v' ? BS_SIZE - f.length : BS_SIZE - 1;
        const maxCol = orientation === 'h' ? BS_SIZE - f.length : BS_SIZE - 1;
        const candidate: PlacedShip = {
          id: f.id,
          orientation,
          row: Math.floor(random() * (maxRow + 1)),
          col: Math.floor(random() * (maxCol + 1)),
        };
        if (validateFleetPartial([...ships, candidate])) {
          ships.push(candidate);
          placed = true;
        }
      }
      if (!placed) {
        okFleet = false;
        break;
      }
    }
    if (okFleet) return ships;
  }
}

/** True if the given (possibly incomplete) list of ships fits without overlap. */
export function validateFleetPartial(ships: PlacedShip[]): boolean {
  const occupied = new Set<string>();
  for (const ship of ships) {
    for (const { row, col } of shipCells(ship)) {
      if (row < 0 || col < 0 || row >= BS_SIZE || col >= BS_SIZE) return false;
      const k = `${row},${col}`;
      if (occupied.has(k)) return false;
      occupied.add(k);
    }
  }
  return true;
}

const shipSchema = z
  .object({
    id: z.enum(FLEET.map((f) => f.id) as [ShipId, ...ShipId[]]),
    row: z.number().int().min(0).max(BS_SIZE - 1),
    col: z.number().int().min(0).max(BS_SIZE - 1),
    orientation: z.enum(['h', 'v']),
  })
  .strict();

function sunkShips(board: PrivateBoard): PlacedShip[] {
  if (!board.ships) return [];
  const hits = new Set(board.shots.filter((s) => s.hit).map((s) => `${s.row},${s.col}`));
  return board.ships.filter((ship) => shipCells(ship).every((c) => hits.has(`${c.row},${c.col}`)));
}

export const battleship: GameModule<BattleshipState, BattleshipView, BattleshipMove> = {
  type: 'battleship',
  moveSchema: z.discriminatedUnion('type', [
    z.object({ type: z.literal('place'), ships: z.array(shipSchema).max(FLEET.length) }).strict(),
    z
      .object({ type: z.literal('fire'), row: z.number().int().min(0).max(BS_SIZE - 1), col: z.number().int().min(0).max(BS_SIZE - 1) })
      .strict(),
  ]) as z.ZodType<BattleshipMove>,
  create: (_o, starter) => ({
    ...baseState(starter, null),
    phase: 'placement',
    boards: [
      { ships: null, shots: [] },
      { ships: null, shots: [] },
    ],
    lastShot: null,
  }),
  applyMove(prev, player, move) {
    if (prev.finished) return fail('The match is already over.');
    if (move.type === 'place') {
      if (prev.phase !== 'placement') return fail('Ships can only be placed before the battle starts.');
      if (prev.boards[player].ships) return fail('Your fleet is already deployed.');
      const error = validateFleet(move.ships);
      if (error) return fail(error);
      const state = clone(prev);
      state.boards[player].ships = move.ships.map((s) => ({ ...s }));
      if (state.boards[0].ships && state.boards[1].ships) {
        state.phase = 'battle';
        state.turn = state.starter;
      }
      return ok(state);
    }
    // fire
    if (prev.phase !== 'battle') return fail('Wait until both fleets are deployed.');
    if (prev.turn !== player) return fail('It is not your turn.');
    const target = prev.boards[other(player)];
    if (target.shots.some((s) => s.row === move.row && s.col === move.col)) return fail('You already fired at that square.');
    const state = clone(prev);
    const board = state.boards[other(player)];
    const hitShip = board.ships!.find((ship) => shipCells(ship).some((c) => c.row === move.row && c.col === move.col));
    const shot: Shot = { row: move.row, col: move.col, hit: !!hitShip };
    board.shots.push(shot);
    if (hitShip) {
      const sunkNow = sunkShips(board).some((s) => s.id === hitShip.id);
      if (sunkNow) {
        shot.sunk = hitShip.id;
        state.scores[player] += 1;
      }
    }
    state.lastShot = { ...shot, by: player };
    state.moveCount++;
    if (sunkShips(board).length === FLEET.length) return ok(finishWith(state, player));
    state.turn = other(player);
    return ok(state);
  },
  view(state, viewer) {
    const boardView = (owner: PlayerIndex): BattleshipBoardView => {
      const b = state.boards[owner];
      const visible = state.finished || viewer === owner;
      return {
        placed: b.ships !== null,
        ships: visible && b.ships ? b.ships.map((s) => ({ ...s })) : null,
        shots: b.shots.map((s) => ({ ...s })),
        sunkShips: sunkShips(b),
      };
    };
    const { boards: _hidden, ...rest } = state;
    return { ...rest, boards: [boardView(0), boardView(1)] };
  },
  summary: (s) => `${s.scores[0]} – ${s.scores[1]} ships sunk`,
};
