import type { TicTacToeState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { P_COLOR, type BoardProps } from './types';

function Mark({ player, win }: { player: 0 | 1; win: boolean }) {
  const color = P_COLOR[player];
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn('pointer-events-none absolute inset-[18%] h-[64%] w-[64%] animate-pop', win && 'drop-shadow-[0_0_14px_currentColor]')}
      style={{ color }}
      aria-hidden
    >
      {player === 0 ? (
        <g stroke="currentColor" strokeWidth="13" strokeLinecap="round">
          <line x1="22" y1="22" x2="78" y2="78" strokeDasharray="80" strokeDashoffset="80" className="animate-draw" />
          <line x1="78" y1="22" x2="22" y2="78" strokeDasharray="80" strokeDashoffset="80" className="animate-draw [animation-delay:120ms]" />
        </g>
      ) : (
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="13" strokeDasharray="190" strokeDashoffset="190" className="animate-draw" />
      )}
    </svg>
  );
}

export function TicTacToeBoard({ view, me, canAct, onMove }: BoardProps<TicTacToeState>) {
  const myTurn = canAct && view.turn === me;
  return (
    <div className="mx-auto w-full max-w-[min(420px,calc(100dvh-260px))] min-w-[260px]">
      <p className="mb-3 text-center text-sm text-slate-400">
        You are <span className="font-bold" style={{ color: P_COLOR[me] }}>{me === 0 ? 'X' : 'O'}</span>
      </p>
      <div className="grid aspect-square grid-cols-3 grid-rows-3 gap-2 rounded-3xl bg-ink-950/60 p-2 sm:gap-3 sm:p-3">
        {view.board.map((cell, i) => {
          const win = view.winningLine?.includes(i) ?? false;
          const playable = myTurn && cell === null;
          return (
            <button
              key={i}
              aria-label={`Square ${i + 1}${cell === null ? '' : cell === 0 ? ', X' : ', O'}`}
              disabled={!playable}
              onClick={() => onMove({ cell: i })}
              className={cn(
                'relative min-h-0 min-w-0 overflow-hidden rounded-2xl border transition',
                win ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/[0.06] bg-ink-800/70',
                playable && 'hover:border-violet-400/50 hover:bg-violet-500/10',
              )}
            >
              {cell !== null && <Mark player={cell} win={win} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
