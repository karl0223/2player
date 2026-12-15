import { z } from 'zod';
import type { BaseGameState, PlayerIndex } from '../types';
import { baseState, clone, fail, finishWith, ok, other, turnGuard, type GameModule } from './common';

/**
 * Field geometry (grid points):
 *   x: 0..PS_WIDTH, y: 0..PS_HEIGHT inside the pitch, plus goal points at
 *   y = -1 (top goal, attacked by Player 1) and y = PS_HEIGHT + 1 (bottom goal, attacked by Player 2),
 *   with x in [GOAL_LEFT, GOAL_RIGHT].
 */
export const PS_WIDTH = 8;
export const PS_HEIGHT = 10;
export const PS_GOAL_LEFT = PS_WIDTH / 2 - 1;
export const PS_GOAL_RIGHT = PS_WIDTH / 2 + 1;
export const PS_CENTER = { x: PS_WIDTH / 2, y: PS_HEIGHT / 2 };

export interface Point {
  x: number;
  y: number;
}

export interface PaperSoccerEdge {
  from: Point;
  to: Point;
  player: PlayerIndex;
}

export interface PaperSoccerState extends BaseGameState {
  ball: Point;
  edges: PaperSoccerEdge[];
  /** Keys of points that already touch a drawn line. */
  visited: string[];
  /** The path drawn during the current player's turn (for highlighting). */
  currentPath: Point[];
  /** Player index → goal they attack ('top' | 'bottom'). Player 1 attacks the top goal. */
  goalScored: 'top' | 'bottom' | null;
  stuck: boolean;
}

export type PaperSoccerMove = { x: number; y: number };

export const pointKey = (p: Point) => `${p.x},${p.y}`;
export const edgeKey = (a: Point, b: Point) => {
  const [p, q] = [pointKey(a), pointKey(b)].sort();
  return `${p}|${q}`;
};

const inGoalX = (x: number) => x >= PS_GOAL_LEFT && x <= PS_GOAL_RIGHT;

export function isPoint(p: Point): boolean {
  if (p.x >= 0 && p.x <= PS_WIDTH && p.y >= 0 && p.y <= PS_HEIGHT) return true;
  return (p.y === -1 || p.y === PS_HEIGHT + 1) && inGoalX(p.x);
}

export const isGoalPoint = (p: Point) => p.y === -1 || p.y === PS_HEIGHT + 1;

/** Points on the pitch boundary – the ball bounces off them. The goal mouth centre is open. */
export function isBorderPoint(p: Point): boolean {
  if (p.x === 0 || p.x === PS_WIDTH) return true;
  if (p.y === 0 || p.y === PS_HEIGHT) return p.x !== PS_WIDTH / 2;
  return false;
}

function isBorderEdge(a: Point, b: Point): boolean {
  if (a.x === b.x && (a.x === 0 || a.x === PS_WIDTH)) return true;
  for (const line of [0, PS_HEIGHT]) {
    if (a.y === line && b.y === line && !(inGoalX(a.x) && inGoalX(b.x))) return true;
  }
  return false;
}

export function isLegalStep(state: Pick<PaperSoccerState, 'edges'> & { usedEdges?: Set<string> }, from: Point, to: Point): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) return false;
  if (!isPoint(to) || isGoalPoint(from)) return false;
  if (isBorderEdge(from, to)) return false;
  if (isGoalPoint(to)) {
    // Must shoot from the goal mouth and not slide along a goal post.
    if (!inGoalX(from.x)) return false;
    if (dx === 0 && (from.x === PS_GOAL_LEFT || from.x === PS_GOAL_RIGHT)) return false;
  }
  const used = state.usedEdges ?? new Set(state.edges.map((e) => edgeKey(e.from, e.to)));
  return !used.has(edgeKey(from, to));
}

export function legalMoves(state: Pick<PaperSoccerState, 'edges' | 'ball'>): Point[] {
  const usedEdges = new Set(state.edges.map((e) => edgeKey(e.from, e.to)));
  const res: Point[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const to = { x: state.ball.x + dx, y: state.ball.y + dy };
      if (isLegalStep({ edges: state.edges, usedEdges }, state.ball, to)) res.push(to);
    }
  }
  return res;
}

export const paperSoccer: GameModule<PaperSoccerState, PaperSoccerState, PaperSoccerMove> = {
  type: 'paper-soccer',
  moveSchema: z.object({ x: z.number().int().min(-1).max(PS_WIDTH + 1), y: z.number().int().min(-1).max(PS_HEIGHT + 1) }).strict(),
  create: (_o, starter) => ({
    ...baseState(starter),
    ball: { ...PS_CENTER },
    edges: [],
    visited: [],
    currentPath: [{ ...PS_CENTER }],
    goalScored: null,
    stuck: false,
  }),
  applyMove(prev, player, to) {
    const err = turnGuard(prev, player);
    if (err) return fail(err);
    if (!isLegalStep(prev, prev.ball, to)) return fail('You cannot move the ball there.');

    const state = clone(prev);
    const from = state.ball;
    const visited = new Set(state.visited);
    const bounce = visited.has(pointKey(to)) || isBorderPoint(to);
    state.edges.push({ from, to, player });
    visited.add(pointKey(from));
    visited.add(pointKey(to));
    state.visited = [...visited];
    state.ball = { ...to };
    state.moveCount++;
    state.currentPath.push({ ...to });

    if (to.y === -1) {
      state.goalScored = 'top';
      state.scores[0] = 1;
      return ok(finishWith(state, 0));
    }
    if (to.y === PS_HEIGHT + 1) {
      state.goalScored = 'bottom';
      state.scores[1] = 1;
      return ok(finishWith(state, 1));
    }

    const next: PlayerIndex = bounce ? player : other(player);
    if (!bounce) state.currentPath = [{ ...to }];
    if (legalMoves(state).length === 0) {
      // The player who must move but cannot is blocked and loses.
      state.stuck = true;
      state.scores[other(next)] = 1;
      return ok(finishWith(state, other(next)));
    }
    state.turn = next;
    return ok(state);
  },
  view: (s) => s,
  summary: (s) => (s.stuck ? 'Win by blocking the ball' : s.goalScored ? `Goal after ${s.moveCount} kicks` : '—'),
};
