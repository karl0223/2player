import { Dices } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { backgammonLegal, type BackgammonState, type BgFrom } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const DIE_DOTS: Record<number, [number, number][]> = {
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
};
export function Die({ value, used }: { value: number; used?: boolean }) {
  return (
    <span className={cn('grid size-9 grid-cols-3 grid-rows-3 gap-0.5 rounded-lg bg-white p-1.5 shadow-md', used && 'opacity-30')} aria-label={`Die ${value}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={cn('rounded-full', DIE_DOTS[value].some(([r, c]) => r * 3 + c === i) ? 'bg-slate-900' : '')} />
      ))}
    </span>
  );
}

function Checkers({ n, p, top }: { n: number; p: 0 | 1; top: boolean }) {
  const shown = Math.min(n, 5);
  return (
    <div className={cn('absolute inset-x-0 flex items-center gap-[1px]', top ? 'top-0 flex-col' : 'bottom-0 flex-col-reverse')}>
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className="relative grid aspect-square w-[86%] place-items-center rounded-full border border-black/30 text-[9px] font-bold text-white shadow" style={{ background: p === 0 ? '#7c3aed' : '#0284c7' }}>
          {i === shown - 1 && n > 5 ? n : ''}
        </span>
      ))}
    </div>
  );
}

export function BackgammonBoard({ view, me, names, canAct, onMove }: BoardProps<BackgammonState>) {
  const myTurn = canAct && view.turn === me;
  const [sel, setSel] = useState<BgFrom | null>(null);
  useEffect(() => setSel(null), [view.moveCount, view.phase]);
  const legal = useMemo(() => (myTurn && view.phase === 'move' ? backgammonLegal(view, me, view.dice) : []), [myTurn, view, me]);
  const sources = new Set(legal.map((m) => m.from));
  const dests = sel === null ? [] : legal.filter((m) => m.from === sel).map((m) => m.to);
  const sign = me === 0 ? 1 : -1;
  // Both players see their home board bottom-right.
  const top = me === 0 ? Array.from({ length: 12 }, (_, i) => 12 + i) : Array.from({ length: 12 }, (_, i) => 11 - i);
  const bottom = me === 0 ? Array.from({ length: 12 }, (_, i) => 11 - i) : Array.from({ length: 12 }, (_, i) => 12 + i);

  const point = (i: number, isTop: boolean) => {
    const v = view.points[i];
    const owner: 0 | 1 = v > 0 ? 0 : 1;
    const canFrom = sources.has(i);
    const isDest = dests.includes(i);
    const dark = i % 2 === 0;
    return (
      <button
        key={i}
        disabled={!myTurn || (!canFrom && !isDest)}
        onClick={() => (isDest ? onMove({ type: 'move', from: sel, to: i }) : setSel(sel === i ? null : i))}
        aria-label={`Point ${me === 0 ? i + 1 : 24 - i}: ${Math.abs(v)} ${v === 0 ? '' : v * sign > 0 ? 'yours' : 'opponent'}`}
        className={cn('relative h-full min-w-0', sel === i && 'bg-amber-300/20', isDest && 'bg-emerald-400/25')}
      >
        <span
          className="absolute inset-x-[6%] h-[92%]"
          style={{ [isTop ? 'top' : 'bottom']: 0, clipPath: isTop ? 'polygon(0 0,100% 0,50% 100%)' : 'polygon(50% 0,100% 100%,0 100%)', background: dark ? '#9a3412' : '#fcd34d' }}
        />
        {v !== 0 && <Checkers n={Math.abs(v)} p={owner} top={isTop} />}
        {canFrom && sel !== i && <span className={cn('absolute inset-x-0 mx-auto size-1.5 rounded-full bg-emerald-300', isTop ? 'bottom-1' : 'top-1')} />}
      </button>
    );
  };

  const half = (pts: number[], isTop: boolean) => (
    <div className="grid h-full grid-cols-[repeat(6,1fr)_0.6fr_repeat(6,1fr)]">
      {pts.slice(0, 6).map((i) => point(i, isTop))}
      <div className="bg-amber-950/60" />
      {pts.slice(6).map((i) => point(i, isTop))}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[640px]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {view.rolled.map((d, i) => (
            <Die key={i} value={d} used={view.phase === 'move' && view.rolled[0] !== view.rolled[1] && !view.dice.includes(d)} />
          ))}
          {view.phase === 'move' && view.turn === me && <span className="ml-1 text-xs text-slate-400">{view.dice.length} move{view.dice.length === 1 ? '' : 's'} left</span>}
        </div>
        {myTurn && view.phase === 'roll' && (
          <Button size="sm" icon={<Dices className="size-4" />} onClick={() => onMove({ type: 'roll' })}>
            Roll dice
          </Button>
        )}
      </div>
      <div className="relative overflow-hidden rounded-2xl border-4 border-amber-950 bg-amber-800 shadow-2xl">
        <div className="grid grid-cols-[1fr_auto]">
          <div className="grid h-[min(62vw,340px)] grid-rows-[1fr_0.3fr_1fr] bg-[#14532d]">
            {half(top, true)}
            <div className="flex items-center justify-center gap-3 text-xs">
              {([opp(me), me] as const).map((p) =>
                view.bar[p] > 0 ? (
                  <button
                    key={p}
                    disabled={!(p === me && sources.has('bar'))}
                    onClick={() => setSel('bar')}
                    className={cn('rounded-full px-2 py-0.5 font-bold text-white', sel === 'bar' && p === me && 'ring-2 ring-amber-300')}
                    style={{ background: P_COLOR[p] }}
                  >
                    Bar: {view.bar[p]}
                  </button>
                ) : null,
              )}
            </div>
            {half(bottom, false)}
          </div>
          <div className="flex w-12 flex-col justify-between bg-amber-950 p-1 text-center text-[10px] font-semibold text-amber-100 sm:w-14">
            <div>
              Off
              <div className="text-base" style={{ color: P_COLOR[opp(me)] }}>{view.off[opp(me)]}</div>
            </div>
            <button
              disabled={!dests.includes('off')}
              onClick={() => onMove({ type: 'move', from: sel, to: 'off' })}
              className={cn('rounded-lg py-2', dests.includes('off') ? 'animate-pulse bg-emerald-500 text-white' : 'opacity-60')}
            >
              Bear off
              <div className="text-base" style={{ color: P_COLOR[me] }}>{view.off[me]}</div>
            </button>
          </div>
        </div>
      </div>
      <Hint className="mt-2">
        {view.message ??
          (myTurn ? (view.phase === 'roll' ? 'Roll the dice to start your turn.' : 'Tap a checker with a green dot, then a highlighted point.') : `${names[opp(me)]} is playing…`)}
      </Hint>
    </div>
  );
}
