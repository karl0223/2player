import { NB_CARDS, type NumberBattleView } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint, Panel } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

export function NumberBattleBoard({ view, me, names, canAct, onMove }: BoardProps<NumberBattleView>) {
  const o = opp(me);
  const placed = view.bidPlaced[me];
  const last = view.history.at(-1);
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div className="flex items-center justify-center gap-4">
        <div className="text-center">
          <p className="text-xs uppercase tracking-wider text-slate-500">Prize</p>
          <div className="mt-1 grid h-28 w-20 animate-pop place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 font-display text-5xl font-black text-ink-950 shadow-xl" key={view.round}>
            {view.prize ?? '–'}
          </div>
          {view.carry > 0 && <p className="mt-1 text-xs font-semibold text-amber-300">+{view.carry} carried</p>}
        </div>
        <div className="space-y-1 text-sm">
          <p>Round {Math.min(view.round + 1, NB_CARDS)} / {NB_CARDS}</p>
          {([me, o] as const).map((p) => (
            <p key={p} className="flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', view.bidPlaced[p] ? 'bg-emerald-400' : 'animate-pulse bg-slate-500')} />
              <span style={{ color: P_COLOR[p] }}>{p === me ? 'You' : names[p]}</span> {view.bidPlaced[p] ? 'played' : 'choosing…'}
            </p>
          ))}
        </div>
      </div>
      <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">Your cards</p>
      <div className="grid grid-cols-9 gap-1">
        {Array.from({ length: NB_CARDS }, (_, i) => i + 1).map((n) => {
          const has = view.myHand.includes(n) || view.myBid === n;
          return (
            <button
              key={n}
              disabled={!canAct || placed || !view.myHand.includes(n)}
              onClick={() => onMove({ card: n })}
              className={cn(
                'aspect-[3/4] rounded-xl font-display text-xl font-black transition active:scale-95',
                view.myBid === n ? 'bg-violet-500 text-white ring-2 ring-white' : has ? 'bg-white text-indigo-700 hover:-translate-y-0.5' : 'bg-white/[0.04] text-slate-700',
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">Rival still holds: {view.opponentHand.join(' ') || '–'}</p>
      {view.history.length > 0 && (
        <Panel className="mt-3">
          <ol className="flex flex-wrap gap-1.5 text-xs">
            {view.history.map((h, i) => (
              <li key={i} className="rounded-lg bg-white/[0.05] px-2 py-1" style={{ borderLeft: `3px solid ${h.winner === null ? '#64748b' : P_COLOR[h.winner]}` }}>
                🏆{h.prize}: {h.bids[me]} vs {h.bids[o]}
              </li>
            ))}
          </ol>
        </Panel>
      )}
      <Hint className="mt-2">
        {last ? (last.winner === null ? `Tie on ${last.bids[0]} – the prize carries over!` : `${last.winner === me ? 'You' : names[last.winner]} won ${last.points} point${last.points === 1 ? '' : 's'} (${last.bids[me]} vs ${last.bids[o]})`) : 'Play a card in secret. Higher card takes the prize.'}
      </Hint>
    </div>
  );
}
