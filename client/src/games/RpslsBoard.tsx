import { Check, Hourglass } from 'lucide-react';
import { RPSLS_BEATS, RPSLS_CHOICES, type RpslsChoice, type RpslsView } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const EMOJI: Record<RpslsChoice, string> = { rock: '✊', paper: '✋', scissors: '✌️', lizard: '🦎', spock: '🖖' };
const LABEL: Record<RpslsChoice, string> = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors', lizard: 'Lizard', spock: 'Spock' };

export function RpslsBoard({ view, me, names, canAct, onMove }: BoardProps<RpslsView>) {
  const o = opp(me);
  const last = view.rounds.at(-1);
  const verb = last && last.winner !== null ? RPSLS_BEATS[last.choices[last.winner]][last.choices[opp(last.winner)]] : null;
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <p className="mb-3 text-center text-sm text-slate-400">Best of {view.bestOf} · first to <b className="text-slate-200">{view.target}</b></p>
      <div key={view.rounds.length} className={cn('glass mb-4 grid h-32 grid-cols-[1fr_auto_1fr] items-center px-4 text-center', last && 'animate-pop')}>
        {last ? (
          <>
            <div><span className="text-5xl">{EMOJI[last.choices[me]]}</span><p className="text-xs font-semibold" style={{ color: P_COLOR[me] }}>You</p></div>
            <p className="max-w-36 text-xs font-bold text-slate-300">
              {last.winner === null ? 'DRAW' : `${LABEL[last.choices[last.winner]]} ${verb} ${LABEL[last.choices[opp(last.winner)]]}`}
            </p>
            <div><span className="text-5xl">{EMOJI[last.choices[o]]}</span><p className="truncate text-xs font-semibold" style={{ color: P_COLOR[o] }}>{names[o]}</p></div>
          </>
        ) : (
          <p className="col-span-3 text-sm text-slate-400">Pick in secret – both choices are revealed together.</p>
        )}
      </div>
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {RPSLS_CHOICES.map((c) => (
          <button
            key={c}
            disabled={!canAct || view.chosen[me]}
            onClick={() => onMove({ choice: c })}
            className={cn(
              'flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border p-2 transition',
              view.myChoice === c ? 'border-fuchsia-400/70 bg-fuchsia-500/15' : 'border-white/[0.07] bg-ink-800/60',
              canAct && !view.chosen[me] && 'hover:-translate-y-1 hover:bg-fuchsia-500/10',
              view.chosen[me] && view.myChoice !== c && 'opacity-40',
            )}
          >
            <span className="text-3xl sm:text-4xl">{EMOJI[c]}</span>
            <span className="text-[11px] font-semibold sm:text-xs">{LABEL[c]}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        {([me, o] as const).map((p) => (
          <div key={p} className="glass flex items-center gap-2 px-4 py-3">
            {view.chosen[p] ? <Check className="size-4 text-emerald-300" /> : <Hourglass className="size-4 animate-pulse text-slate-500" />}
            <span className="truncate"><b style={{ color: P_COLOR[p] }}>{p === me ? 'You' : names[p]}</b> {view.chosen[p] ? 'locked in' : 'choosing…'}</span>
          </div>
        ))}
      </div>
      <Hint className="mt-3">Scissors cuts paper · paper covers rock · rock crushes lizard · lizard poisons Spock · Spock smashes scissors…</Hint>
    </div>
  );
}
