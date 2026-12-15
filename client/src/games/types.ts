import type { PlayerIndex } from '@shared/types';

export interface BoardProps<V = unknown> {
  /** The per-player view sent by the server (secrets already removed). */
  view: V;
  me: PlayerIndex;
  names: [string, string];
  /** Whether the match is live and the socket is connected. */
  canAct: boolean;
  onMove: (move: unknown) => void;
  /** Continuous controls for real-time games. */
  onInput: (input: unknown) => void;
}

export const P_COLOR = ['#a78bfa', '#38bdf8'] as const;
export const P_FILL = ['rgba(139,92,246,0.25)', 'rgba(56,189,248,0.22)'] as const;
export const opp = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);
