import { Gem } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { NimState } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { P_COLOR, type BoardProps } from './types';

const PILE_COLORS = ['text-emerald-300', 'text-sky-300', 'text-fuchsia-300'];

export function NimBoard({ view, me, names, canAct, onMove }: BoardProps<NimState>) {
  const myTurn = canAct && view.turn === me;
  const [sel, setSel] = useState<{ pile: number; count: number } | null>(null);
  useEffect(() => setSel(null), [view.moveCount]);

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <p className="mb-4 text-center text-sm text-slate-400">Take one or more gems from a single pile. Whoever takes the <b className="text-slate-200">last gem</b> wins.</p>
      <div className="space-y-3">
        {view.piles.map((count, p) => (
          <div key={p} className={cn('glass flex items-center gap-3 p-3 sm:p-4', sel?.pile === p && 'border-violet-400/50')}>
            <span className="w-14 shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pile {p + 1}
              <span className="block font-display text-xl text-slate-200">{count}</span>
            </span>
            <div className="flex min-h-12 flex-1 flex-wrap gap-1.5 sm:gap-2">
              {Array.from({ length: view.initialPiles[p] }, (_, i) => {
                const present = i < count;
                // Selecting gem i takes it and every gem after it.
                const selected = sel?.pile === p && i >= count - sel.count && present;
                return (
                  <button
                    key={i}
                    disabled={!myTurn || !present}
                    aria-label={present ? `Take ${count - i} from pile ${p + 1}` : 'Taken'}
                    onClick={() => setSel({ pile: p, count: count - i })}
                    className={cn(
                      'grid size-10 place-items-center rounded-xl transition sm:size-11',
                      !present && 'opacity-15',
                      present && 'bg-white/[0.04]',
                      selected && 'scale-90 bg-rose-500/20 ring-2 ring-rose-400/70',
                      myTurn && present && !selected && 'hover:-translate-y-0.5 hover:bg-white/10',
                    )}
                  >
                    <Gem className={cn('size-6', selected ? 'text-rose-300' : PILE_COLORS[p], present && 'drop-shadow-[0_0_6px_currentColor]')} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-col items-center gap-2">
        <Button size="lg" disabled={!myTurn || !sel} onClick={() => sel && onMove(sel)}>
          {sel ? `Take ${sel.count} from pile ${sel.pile + 1}` : myTurn ? 'Tap a gem to select' : 'Waiting…'}
        </Button>
        <p className="min-h-4 text-xs text-slate-500">
          {view.lastMove ? (
            <>
              Last move: <span style={{ color: P_COLOR[view.lastMove.player] }}>{names[view.lastMove.player]}</span> took {view.lastMove.count} from pile {view.lastMove.pile + 1}
            </>
          ) : (
            'Tip: tapping a gem selects it and every gem to its right.'
          )}
        </p>
      </div>
    </div>
  );
}
