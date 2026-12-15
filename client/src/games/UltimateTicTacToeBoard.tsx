import type { UltimateState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { P_COLOR, type BoardProps } from './types';

const sym = (p: 0 | 1) => (p === 0 ? '✕' : '○');

export function UltimateTicTacToeBoard({ view, me, canAct, onMove }: BoardProps<UltimateState>) {
  const myTurn = canAct && view.turn === me;
  const playable = (b: number) => view.small[b] === null && (view.active === null || view.active === b);
  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(520px,calc(100dvh-260px))]">
      <Hint className="mb-2">
        You are <b style={{ color: P_COLOR[me] }}>{sym(me)}</b> · {view.active === null ? 'play in any open board' : 'play in the highlighted board'}
      </Hint>
      <div className="grid aspect-square grid-cols-3 grid-rows-3 gap-1.5 rounded-2xl bg-ink-950/70 p-1.5 sm:gap-2 sm:p-2">
        {view.boards.map((cells, b) => {
          const owner = view.small[b];
          const active = myTurn && playable(b);
          return (
            <div
              key={b}
              className={cn(
                'relative grid min-h-0 grid-cols-3 grid-rows-3 gap-[2px] rounded-lg p-[2px] transition sm:gap-1 sm:p-1',
                active ? 'bg-violet-500/25 ring-2 ring-violet-400/70' : 'bg-white/[0.04]',
                view.winningLine?.includes(b) && 'ring-2 ring-amber-300',
              )}
            >
              {cells.map((cell, c) => (
                <button
                  key={c}
                  disabled={!active || cell !== null}
                  onClick={() => onMove({ board: b, cell: c })}
                  aria-label={`Board ${b + 1}, square ${c + 1}${cell === null ? '' : cell === 0 ? ', X' : ', O'}`}
                  className={cn('relative grid min-h-0 min-w-0 place-items-center rounded-[4px] bg-ink-800/80 text-[clamp(10px,3.2vw,22px)] font-black leading-none', active && cell === null && 'hover:bg-violet-500/30', view.lastMove?.board === b && view.lastMove.cell === c && 'ring-1 ring-white/60')}
                  style={{ color: cell !== null ? P_COLOR[cell] : undefined }}
                >
                  {cell !== null && sym(cell)}
                </button>
              ))}
              {owner !== null && (
                <div className="absolute inset-0 grid place-items-center rounded-lg bg-ink-950/75 text-[clamp(36px,14vw,90px)] font-black leading-none" style={{ color: owner === 'draw' ? '#64748b' : P_COLOR[owner] }}>
                  {owner === 'draw' ? '–' : sym(owner)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
