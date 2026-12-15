import { useEffect, useState } from 'react';
import { MORRIS_ADJ, MORRIS_MILLS, MORRIS_POINTS, morrisCanFly, morrisRemovable, type MorrisState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const G = 10; // grid spacing

export function NineMensMorrisBoard({ view, me, canAct, onMove }: BoardProps<MorrisState>) {
  const myTurn = canAct && view.turn === me;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [view.moveCount, view.removing]);
  const placing = view.toPlace[me] > 0;
  const flying = morrisCanFly(view, me);
  const removable = myTurn && view.removing ? morrisRemovable(view.board, opp(me)) : [];
  const targets = sel !== null ? (flying ? view.board.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0) : MORRIS_ADJ[sel].filter((j) => view.board[j] === null)) : [];
  const hint = !myTurn
    ? ' '
    : view.removing
      ? 'Mill! Tap an opponent piece to remove it.'
      : placing
        ? `Tap an empty point to place a piece (${view.toPlace[me]} left).`
        : flying
          ? 'You can fly: pick a piece, then any empty point.'
          : 'Pick a piece, then an adjacent empty point.';
  const click = (i: number) => {
    if (!myTurn) return;
    if (view.removing) return removable.includes(i) && onMove({ type: 'remove', point: i });
    if (placing) return view.board[i] === null && onMove({ type: 'place', point: i });
    if (view.board[i] === me) return setSel(i === sel ? null : i);
    if (sel !== null && targets.includes(i)) onMove({ type: 'move', from: sel, to: i });
  };
  const lines: [number, number][] = [];
  for (const [a, b, c] of MORRIS_MILLS) lines.push([a, b], [b, c]);
  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(480px,calc(100dvh-280px))]">
      <div className="mb-2 flex justify-between text-xs text-slate-400">
        {[me, opp(me)].map((p) => (
          <span key={p} className="flex items-center gap-1.5">
            <span className="size-3 rounded-full" style={{ background: P_COLOR[p] }} />
            {p === me ? 'You' : 'Rival'}: {view.toPlace[p]} to place · {view.board.filter((x) => x === p).length} on board
          </span>
        ))}
      </div>
      <svg viewBox="-6 -6 72 72" className="w-full touch-manipulation select-none rounded-2xl bg-amber-100/90 shadow-2xl" role="grid" aria-label="Nine Men's Morris board">
        {lines.map(([a, b], k) => (
          <line key={k} x1={MORRIS_POINTS[a][1] * G} y1={MORRIS_POINTS[a][0] * G} x2={MORRIS_POINTS[b][1] * G} y2={MORRIS_POINTS[b][0] * G} stroke="#78350f" strokeWidth="0.8" />
        ))}
        {view.lastMill && myTurn === false && view.lastMill.map((i) => <circle key={`m${i}`} cx={MORRIS_POINTS[i][1] * G} cy={MORRIS_POINTS[i][0] * G} r="4.6" fill="none" stroke="#f59e0b" strokeWidth="0.6" />)}
        {MORRIS_POINTS.map(([r, c], i) => {
          const owner = view.board[i];
          const clickable = myTurn && (view.removing ? removable.includes(i) : placing ? owner === null : owner === me || targets.includes(i));
          return (
            <g key={i} role="button" aria-label={`Point ${i + 1}${owner === null ? '' : owner === me ? ', yours' : ', opponent'}`} className={cn(clickable && 'cursor-pointer')} onClick={() => click(i)}>
              <circle cx={c * G} cy={r * G} r="4.5" fill="transparent" />
              <circle cx={c * G} cy={r * G} r="1.3" fill="#78350f" />
              {owner !== null && (
                <circle cx={c * G} cy={r * G} r="3.6" fill={P_COLOR[owner]} stroke={sel === i ? '#facc15' : view.lastMove?.to === i ? '#ffffff' : '#1e1b4b'} strokeWidth={sel === i ? 1 : 0.5} />
              )}
              {removable.includes(i) && <circle cx={c * G} cy={r * G} r="4.3" fill="none" stroke="#ef4444" strokeWidth="0.8" className="animate-pulse" />}
              {targets.includes(i) && <circle cx={c * G} cy={r * G} r="1.8" fill="#10b981" />}
            </g>
          );
        })}
      </svg>
      <Hint className="mt-2">{hint}</Hint>
    </div>
  );
}
