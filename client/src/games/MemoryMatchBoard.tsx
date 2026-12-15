import type { MemoryView } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

export function MemoryMatchBoard({ view, me, names, canAct, onMove }: BoardProps<MemoryView>) {
  const myTurn = canAct && view.turn === me;
  return (
    <div className="mx-auto w-full max-w-[min(560px,calc((100dvh-260px)*1.5))]">
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {view.cards.map((sym, i) => {
          const owner = view.matchedBy[i];
          const faceUp = sym !== null;
          return (
            <button
              key={i}
              disabled={!myTurn || owner !== null || view.faceUp.includes(i)}
              onClick={() => onMove({ card: i })}
              aria-label={faceUp ? `Card ${i + 1}: ${sym}` : `Card ${i + 1}, face down`}
              className="aspect-[3/4] [perspective:600px]"
            >
              <span className={cn('relative block size-full transition-transform duration-300 [transform-style:preserve-3d]', faceUp && '[transform:rotateY(180deg)]')}>
                <span className={cn('absolute inset-0 grid place-items-center rounded-xl border border-white/10 bg-gradient-to-br from-violet-600 to-indigo-800 text-2xl text-white/30 [backface-visibility:hidden]', myTurn && 'hover:brightness-125')}>
                  ?
                </span>
                <span
                  className="absolute inset-0 grid place-items-center rounded-xl bg-slate-100 text-[clamp(22px,6.5vw,44px)] [backface-visibility:hidden] [transform:rotateY(180deg)]"
                  style={{ boxShadow: owner !== null ? `inset 0 0 0 3px ${P_COLOR[owner]}` : view.lastMismatch?.includes(i) ? 'inset 0 0 0 3px #f43f5e' : undefined }}
                >
                  {sym}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <Hint className="mt-3">
        {view.lastMatch ? 'Match! Go again.' : view.lastMismatch ? 'No match – memorise them!' : myTurn ? 'Flip two cards.' : `${names[opp(me)]} is flipping…`}
      </Hint>
    </div>
  );
}
