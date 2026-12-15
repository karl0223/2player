import { useState } from 'react';
import { C4_COLS, C4_ROWS, type ConnectFourState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { P_COLOR, type BoardProps } from './types';

export function ConnectFourBoard({ view, me, canAct, onMove }: BoardProps<ConnectFourState>) {
  const myTurn = canAct && view.turn === me;
  const [hover, setHover] = useState<number | null>(null);
  const isWin = (r: number, c: number) => view.winningLine?.some((w) => w.row === r && w.col === c) ?? false;
  const columnFull = (c: number) => view.board[0][c] !== null;

  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(560px,calc((100dvh-250px)*7/6))]">
      {/* Drop indicator row */}
      <div className="grid grid-cols-7 gap-1.5 px-2.5 sm:gap-2 sm:px-3">
        {Array.from({ length: C4_COLS }, (_, c) => (
          <div key={c} className="grid h-8 place-items-center">
            {myTurn && hover === c && !columnFull(c) && (
              <span className="size-5 animate-bounce rounded-full" style={{ background: P_COLOR[me] }} />
            )}
          </div>
        ))}
      </div>
      <div
        className="relative grid grid-cols-7 gap-1.5 rounded-3xl bg-gradient-to-b from-indigo-600 to-indigo-800 p-2.5 shadow-2xl shadow-indigo-950/60 sm:gap-2 sm:p-3"
        onMouseLeave={() => setHover(null)}
      >
        {Array.from({ length: C4_COLS }, (_, c) => (
          <button
            key={c}
            aria-label={`Drop disc in column ${c + 1}`}
            disabled={!myTurn || columnFull(c)}
            onMouseEnter={() => setHover(c)}
            onFocus={() => setHover(c)}
            onClick={() => onMove({ column: c })}
            className={cn('flex flex-col gap-1.5 rounded-2xl transition sm:gap-2', myTurn && !columnFull(c) && 'hover:bg-white/10')}
          >
            {Array.from({ length: C4_ROWS }, (_, r) => {
              const cell = view.board[r][c];
              const last = view.lastMove?.row === r && view.lastMove?.col === c;
              return (
                <span key={r} className="relative aspect-square w-full overflow-hidden rounded-full bg-ink-950 shadow-[inset_0_3px_6px_rgba(0,0,0,0.6)]">
                  {cell !== null && (
                    <span
                      className={cn('absolute inset-[6%] rounded-full', last && 'animate-drop', isWin(r, c) && 'ring-4 ring-amber-300')}
                      style={{
                        background: `radial-gradient(circle at 35% 30%, white -40%, ${P_COLOR[cell]} 45%, ${cell === 0 ? '#6d28d9' : '#0369a1'} 100%)`,
                        ['--drop-from' as string]: `-${(r + 1) * 110}%`,
                      }}
                    />
                  )}
                </span>
              );
            })}
          </button>
        ))}
      </div>
    </div>
  );
}
