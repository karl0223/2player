import { Crown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { checkersLegal, type CheckersState } from '@shared/game-rules';
import type { Cell } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { P_COLOR, type BoardProps } from './types';

export function CheckersBoard({ view, me, canAct, onMove }: BoardProps<CheckersState>) {
  const myTurn = canAct && view.turn === me;
  const legal = myTurn ? checkersLegal(view, me) : [];
  const [sel, setSel] = useState<Cell | null>(null);
  useEffect(() => setSel(view.mustContinue), [view.moveCount, view.mustContinue]);
  const flip = me === 1;
  const idx = Array.from({ length: 8 }, (_, i) => (flip ? 7 - i : i));
  const fromHere = (r: number, c: number) => legal.some((m) => m.from.row === r && m.from.col === c);
  const dests = sel ? legal.filter((m) => m.from.row === sel.row && m.from.col === sel.col) : [];
  const mustJump = legal.some((m) => m.capture);
  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(520px,calc(100dvh-260px))]">
      <Hint className="mb-2">{view.mustContinue && myTurn ? 'Keep jumping!' : mustJump && myTurn ? 'A capture is available – you must jump.' : 'Tap a piece, then where to move it.'}</Hint>
      <div className="grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-2xl border-4 border-amber-900 shadow-2xl">
        {idx.map((r) =>
          idx.map((c) => {
            const dark = (r + c) % 2 === 1;
            const piece = view.board[r][c];
            const dest = dests.find((d) => d.to.row === r && d.to.col === c);
            const selected = sel?.row === r && sel?.col === c;
            const last = view.lastMove && ((view.lastMove.from.row === r && view.lastMove.from.col === c) || (view.lastMove.to.row === r && view.lastMove.to.col === c));
            return (
              <button
                key={`${r}-${c}`}
                disabled={!dark || !myTurn}
                onClick={() => {
                  if (dest) onMove({ from: sel, to: { row: r, col: c } });
                  else if (fromHere(r, c) && !view.mustContinue) setSel({ row: r, col: c });
                }}
                aria-label={`${String.fromCharCode(97 + c)}${8 - r}${piece ? (piece.p === me ? ', your piece' : ', opponent piece') : ''}`}
                className={cn('relative min-h-0 min-w-0', dark ? 'bg-amber-800' : 'bg-amber-100', last && dark && 'bg-amber-700')}
              >
                {piece && (
                  <span
                    className={cn('absolute inset-[12%] grid place-items-center rounded-full border-2 shadow-[inset_0_-3px_0_rgba(0,0,0,0.35)] transition', selected && 'ring-4 ring-amber-300', fromHere(r, c) && !selected && 'ring-2 ring-white/50')}
                    style={{ background: piece.p === 0 ? '#7c3aed' : '#0284c7', borderColor: P_COLOR[piece.p] }}
                  >
                    {piece.king && <Crown className="size-[55%] text-amber-200" />}
                  </span>
                )}
                {dest && <span className={cn('absolute inset-[34%] rounded-full', dest.capture ? 'bg-rose-400/80' : 'bg-emerald-300/70')} />}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
