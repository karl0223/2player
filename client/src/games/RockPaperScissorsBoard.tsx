import { Check, Hand, Hourglass, Scissors, Scroll, type LucideIcon } from 'lucide-react';
import { RPS_CHOICES, type RpsChoice, type RpsView } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { P_COLOR, type BoardProps } from './types';

const META: Record<RpsChoice, { label: string; icon: LucideIcon; emoji: string }> = {
  rock: { label: 'Rock', icon: Hand, emoji: '✊' },
  paper: { label: 'Paper', icon: Scroll, emoji: '✋' },
  scissors: { label: 'Scissors', icon: Scissors, emoji: '✌️' },
};

export function RockPaperScissorsBoard({ view, me, names, canAct, onMove }: BoardProps<RpsView>) {
  const opp = me === 0 ? 1 : 0;
  const locked = view.chosen[me];
  const last = view.rounds.at(-1);

  return (
    <div className="mx-auto w-full max-w-[640px]">
      <p className="mb-4 text-center text-sm text-slate-400">
        Best of {view.bestOf} · first to <b className="text-slate-200">{view.target}</b> round wins
      </p>

      {/* Last round reveal – always rendered at a fixed height so nothing below jumps */}
      <div key={view.rounds.length} className={cn('glass mb-4 grid h-28 grid-cols-[1fr_auto_1fr] items-center px-4 text-center sm:h-32', last && 'animate-pop')}>
        {last ? (
          <>
            <div className="flex flex-col items-center gap-1">
              <span className="text-4xl sm:text-6xl" aria-hidden>{META[last.choices[me]].emoji}</span>
              <span className="text-xs font-semibold" style={{ color: P_COLOR[me] }}>You</span>
            </div>
            <span className="font-display text-xs font-bold text-slate-400 sm:text-sm">
              {last.winner === null ? 'DRAW' : last.winner === me ? 'YOU WIN' : 'THEY WIN'}
            </span>
            <div className="flex flex-col items-center gap-1">
              <span className="text-4xl sm:text-6xl" aria-hidden>{META[last.choices[opp]].emoji}</span>
              <span className="max-w-full truncate text-xs font-semibold" style={{ color: P_COLOR[opp] }}>{names[opp]}</span>
            </div>
          </>
        ) : (
          <p className="col-span-3 text-sm text-slate-400">Round 1 – pick in secret. Both choices are revealed together.</p>
        )}
      </div>

      {/* Choices */}
      <div className="grid grid-cols-3 gap-3">
        {RPS_CHOICES.map((c) => {
          const M = META[c];
          const picked = view.myChoice === c;
          return (
            <button
              key={c}
              disabled={!canAct || locked}
              onClick={() => onMove({ choice: c })}
              className={cn(
                'group flex min-h-28 flex-col items-center justify-center gap-2 rounded-3xl border p-3 transition sm:p-6',
                picked ? 'border-fuchsia-400/70 bg-fuchsia-500/15 shadow-lg shadow-fuchsia-900/30' : 'border-white/[0.07] bg-ink-800/60',
                canAct && !locked && 'hover:-translate-y-1 hover:border-fuchsia-400/40 hover:bg-fuchsia-500/10',
                locked && !picked && 'opacity-40',
              )}
            >
              <span className="text-4xl transition group-hover:scale-110 sm:text-6xl" aria-hidden>{M.emoji}</span>
              <span className="flex items-center gap-1 text-xs font-semibold sm:gap-1.5 sm:text-sm">
                <M.icon className="hidden size-4 sm:block" /> {M.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lock status */}
      <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
        {[me, opp].map((p) => (
          <div key={p} className="glass flex items-center gap-2 px-4 py-3">
            {view.chosen[p] ? <Check className="size-4 text-emerald-300" /> : <Hourglass className="size-4 animate-pulse text-slate-500" />}
            <span className="truncate">
              <b style={{ color: P_COLOR[p] }}>{p === me ? 'You' : names[p]}</b> {view.chosen[p] ? 'locked in' : 'choosing…'}
            </span>
          </div>
        ))}
      </div>

      {/* Round log */}
      {view.rounds.length === 0 ? (
        <p className="mt-5 min-h-8 text-center text-xs leading-8 text-slate-500">Round results will appear here.</p>
      ) : (
        <ol className="mt-5 flex min-h-8 flex-wrap justify-center gap-1.5">
          {view.rounds.map((r, i) => (
            <li
              key={i}
              title={`Round ${i + 1}`}
              className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-sm"
              style={r.winner !== null ? { borderColor: P_COLOR[r.winner] } : undefined}
            >
              {META[r.choices[me]].emoji}<span className="text-[10px] text-slate-500">vs</span>{META[r.choices[opp]].emoji}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
