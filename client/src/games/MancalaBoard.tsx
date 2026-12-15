import { pitIndex, storeOf, type MancalaState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

function Seeds({ n }: { n: number }) {
  return (
    <span className="flex flex-wrap items-center justify-center gap-[2px] px-1">
      {Array.from({ length: Math.min(n, 12) }, (_, i) => (
        <span key={i} className="size-1.5 rounded-full bg-amber-200 shadow sm:size-2" />
      ))}
    </span>
  );
}

export function MancalaBoard({ view, me, names, canAct, onMove }: BoardProps<MancalaState>) {
  const myTurn = canAct && view.turn === me;
  const o = opp(me);
  const pit = (p: 0 | 1, i: number) => {
    const n = view.pits[pitIndex(p, i)];
    const clickable = p === me && myTurn && n > 0;
    return (
      <button
        key={`${p}-${i}`}
        disabled={!clickable}
        onClick={() => onMove({ pit: i })}
        aria-label={`${p === me ? 'Your' : 'Opponent'} pit ${i + 1}: ${n} seeds`}
        className={cn(
          'relative flex aspect-square min-w-0 flex-col items-center justify-center gap-0.5 rounded-full bg-amber-950/70 shadow-[inset_0_3px_8px_rgba(0,0,0,0.6)] transition',
          clickable && 'ring-2 ring-emerald-400/60 hover:bg-amber-900',
          view.lastMove && view.lastMove.player === p && view.lastMove.pit === i && 'ring-2 ring-white/40',
        )}
      >
        <Seeds n={n} />
        <span className="text-xs font-bold text-amber-100 sm:text-sm">{n}</span>
      </button>
    );
  };
  const store = (p: 0 | 1) => (
    <div className="flex flex-col items-center justify-center rounded-full bg-amber-950/80 px-1 py-3 shadow-[inset_0_3px_10px_rgba(0,0,0,0.6)]" style={{ outline: `2px solid ${P_COLOR[p]}` }}>
      <span className="font-display text-xl font-bold sm:text-2xl" style={{ color: P_COLOR[p] }}>{view.pits[storeOf(p)]}</span>
      <span className="text-[10px] text-amber-200/70">{p === me ? 'You' : names[p].slice(0, 6)}</span>
    </div>
  );
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <div className="grid grid-cols-[2.6rem_1fr_2.6rem] gap-2 rounded-[2rem] bg-gradient-to-b from-amber-700 to-amber-800 p-2 shadow-2xl sm:grid-cols-[4rem_1fr_4rem] sm:p-3">
        {store(o)}
        <div className="grid grid-rows-2 gap-2">
          <div className="grid grid-cols-6 gap-1.5 sm:gap-2">{[5, 4, 3, 2, 1, 0].map((i) => pit(o, i))}</div>
          <div className="grid grid-cols-6 gap-1.5 sm:gap-2">{[0, 1, 2, 3, 4, 5].map((i) => pit(me, i))}</div>
        </div>
        {store(me)}
      </div>
      <Hint className="mt-2">
        {view.lastMove?.extraTurn ? `${view.lastMove.player === me ? 'You' : names[o]} landed in the store – extra turn!` : view.lastMove?.captured ? `${view.lastMove.player === me ? 'You' : names[o]} captured ${view.lastMove.captured} seeds!` : 'Your pits are the bottom row. Seeds move counter-clockwise into your store on the right.'}
      </Hint>
    </div>
  );
}
