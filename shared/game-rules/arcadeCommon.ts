import type { BaseGameState, PlayerIndex } from '../types';
import { finishWith } from './common';

/** Shared bits for real-time (server-simulated) games. */
export interface ArcadeState extends BaseGameState {
  /** Freeze before play starts / after a point. */
  countdownMs: number;
  /** Short message shown over the field (e.g. "Alex scores!"). */
  banner: string | null;
  /** Simulation time, ms. */
  clock: number;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const len = (x: number, y: number) => Math.hypot(x, y);

/** Advance the countdown; returns true while the game is frozen. */
export function frozen(s: ArcadeState, dt: number): boolean {
  if (s.countdownMs <= 0) return false;
  s.countdownMs = Math.max(0, s.countdownMs - dt);
  if (s.countdownMs === 0) s.banner = null;
  return true;
}

/** Award a point; finishes the match at `target`. Returns true if the match ended. */
export function awardPoint(s: ArcadeState, p: PlayerIndex, target: number, banner: string, pauseMs = 1200): boolean {
  s.scores[p]++;
  s.banner = banner;
  if (s.scores[p] >= target) {
    finishWith(s, p);
    return true;
  }
  s.countdownMs = pauseMs;
  return false;
}

/** Move `cur` toward `target` by at most `maxStep`. */
export const approach = (cur: number, target: number, maxStep: number) => (Math.abs(target - cur) <= maxStep ? target : cur + Math.sign(target - cur) * maxStep);

/** Clamp frame dt so a stalled event loop can't teleport objects. */
export const safeDt = (dtMs: number) => Math.min(dtMs, 60) / 1000;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Push a circle out of a rectangle; returns true if they overlapped. */
export function pushCircleOutOfRect(c: { x: number; y: number }, r: number, rect: Rect): boolean {
  const nx = clamp(c.x, rect.x, rect.x + rect.w);
  const ny = clamp(c.y, rect.y, rect.y + rect.h);
  const dx = c.x - nx;
  const dy = c.y - ny;
  const d = Math.hypot(dx, dy);
  if (d >= r) return false;
  if (d === 0) {
    // Centre inside: push out along the shortest axis.
    const left = c.x - rect.x;
    const right = rect.x + rect.w - c.x;
    const top = c.y - rect.y;
    const bottom = rect.y + rect.h - c.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) c.x = rect.x - r;
    else if (m === right) c.x = rect.x + rect.w + r;
    else if (m === top) c.y = rect.y - r;
    else c.y = rect.y + rect.h + r;
    return true;
  }
  c.x = nx + (dx / d) * r;
  c.y = ny + (dy / d) * r;
  return true;
}

export const pointInRect = (x: number, y: number, r: Rect) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

