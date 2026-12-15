import type { AiDifficulty, GameType, MatchRecord } from '@shared/types';

/**
 * Single-player results, kept in this browser only and completely separate from
 * the multiplayer match history stored with each room.
 */
export interface AiRecord {
  wins: number;
  losses: number;
  draws: number;
  /** Fastest win in ms. */
  bestWinMs?: number;
}
type Store = { v: 1; games: Partial<Record<GameType, Partial<Record<AiDifficulty, AiRecord>>>>; seen: string[] };

const KEY = 'duoplay:ai-stats';
const empty = (): Store => ({ v: 1, games: {}, seen: [] });

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as Store) : null;
    return s && s.v === 1 && s.games && Array.isArray(s.seen) ? s : empty();
  } catch {
    return empty();
  }
}

function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable – stats just won't persist */
  }
}

export function aiStatsFor(game: GameType): Partial<Record<AiDifficulty, AiRecord>> {
  return load().games[game] ?? {};
}

/** Record a finished single-player match once (safe to call repeatedly for the same match). */
export function recordAiMatch(roomCode: string, game: GameType, match: MatchRecord, human: 0 | 1) {
  if (match.mode !== 'ai' || !match.difficulty) return;
  const id = `${roomCode}:${match.matchNumber}:${match.finishedAt}`;
  const s = load();
  if (s.seen.includes(id)) return;
  s.seen = [...s.seen.slice(-199), id];
  const g = (s.games[game] ??= {});
  const r = (g[match.difficulty] ??= { wins: 0, losses: 0, draws: 0 });
  if (match.winner === null) r.draws++;
  else if (match.winner === human) {
    r.wins++;
    if (match.durationMs && (!r.bestWinMs || match.durationMs < r.bestWinMs)) r.bestWinMs = match.durationMs;
  } else r.losses++;
  save(s);
}

export function formatDuration(ms?: number) {
  if (!ms || ms < 0) return '—';
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return m ? `${m}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
}
