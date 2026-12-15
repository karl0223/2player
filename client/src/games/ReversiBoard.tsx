import { reversiMoves, type ReversiState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const DISC = (black: boolean) => (black ? 'radial-gradient(circle at 35% 30%, #64748b, #020617 70%)' : 'radial-gradient(circle at 35% 30%, #ffffff, #cbd5e1 70%)');

export function ReversiBoard({ view, me, names, canAct, onMove }: BoardProps<ReversiState>) {
  const myTurn = canAct && view.turn === me;
  const legal = myTurn ? reversiMoves(view.board, me) : [];
  const isLegal = (r: number, c: number) => legal.some((m) => m.row === r && m.col === c);
  const flipped = (r: number, c: number) => view.flipped.some((f) => f.row === r && f.col === c);
  const iAmBlack = view.black === me;
  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(520px,calc(100dvh-260px))]">
      <Hint className="mb-2">
        You play <b className="text-slate-100">{iAmBlack ? 'Black' : 'White'}</b>
        {view.skipped !== null && ` · ${view.skipped === me ? 'You' : names[opp(me)]} had no move and passed`}
      </Hint>
      <div className="grid aspect-square grid-cols-8 grid-rows-8 gap-[2px] rounded-2xl bg-emerald-950 p-[2px] shadow-2xl sm:gap-1 sm:p-1">
        {view.board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              disabled={!isLegal(r, c)}
              onClick={() => onMove({ row: r, col: c })}
              aria-label={`Row ${r + 1}, column ${c + 1}${cell === null ? '' : cell === view.black ? ', black' : ', white'}`}
              className={cn('relative min-h-0 min-w-0 rounded-[4px] bg-emerald-700 transition sm:rounded-md', isLegal(r, c) && 'hover:bg-emerald-600')}
            >
              {cell !== null && (
                <span
                  className={cn('absolute inset-[10%] rounded-full shadow-md', (flipped(r, c) || (view.lastMove?.row === r && view.lastMove?.col === c)) && 'animate-pop')}
                  style={{ background: DISC(cell === view.black) }}
                />
              )}
              {cell === null && isLegal(r, c) && <span className="absolute inset-[38%] rounded-full" style={{ background: P_COLOR[me], opacity: 0.55 }} />}
              {view.lastMove?.row === r && view.lastMove?.col === c && <span className="absolute inset-[44%] rounded-full bg-rose-500" />}
            </button>
          )),
        )}
      </div>
    </div>
  );
}
