import { Delete, SkipForward } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MAKE24_TARGET_WINS, type Make24State } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

type Token = { kind: 'num'; value: number; card: number } | { kind: 'op'; value: string };

export function Make24Board({ view, me, names, canAct, onMove }: BoardProps<Make24State>) {
  const [tokens, setTokens] = useState<Token[]>([]);
  useEffect(() => setTokens([]), [view.round]);
  const used = new Set(tokens.filter((t) => t.kind === 'num').map((t) => (t as { card: number }).card));
  const expr = tokens.map((t) => (t.kind === 'num' ? t.value : t.value)).join(' ');
  const add = (t: Token) => setTokens([...tokens, t]);
  return (
    <div className="mx-auto w-full max-w-[520px]">
      <p className="mb-3 text-center text-xs uppercase tracking-wider text-slate-500">Round {view.round} · first to {MAKE24_TARGET_WINS}</p>
      <div className="grid grid-cols-4 gap-2">
        {view.numbers.map((n, i) => (
          <button
            key={`${view.round}-${i}`}
            disabled={!canAct || used.has(i)}
            onClick={() => add({ kind: 'num', value: n, card: i })}
            className={cn('aspect-[3/4] animate-pop rounded-2xl bg-gradient-to-br from-white to-slate-200 font-display text-4xl font-black text-indigo-700 shadow-lg transition active:scale-95 sm:text-5xl', used.has(i) && 'opacity-25')}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-3 flex min-h-14 items-center justify-center rounded-2xl border border-white/10 bg-ink-950/60 px-3 font-mono text-2xl tracking-wide">
        {expr || <span className="text-base text-slate-600">Tap numbers and operators</span>}
      </div>
      <div className="mt-2 grid grid-cols-6 gap-1.5">
        {['+', '−', '×', '÷', '(', ')'].map((op) => (
          <button key={op} disabled={!canAct} onClick={() => add({ kind: 'op', value: op })} className="h-12 rounded-xl bg-white/[0.08] font-display text-2xl font-bold hover:bg-white/15 active:scale-95">
            {op}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[auto_auto_1fr] gap-2">
        <Button variant="secondary" onClick={() => setTokens(tokens.slice(0, -1))} disabled={!tokens.length} aria-label="Undo" icon={<Delete className="size-4" />} />
        <Button
          variant="secondary"
          disabled={!canAct || view.skipVotes[me]}
          onClick={() => onMove({ type: 'skip' })}
          icon={<SkipForward className="size-4" />}
        >
          {view.skipVotes[me] ? 'Skip voted' : 'Skip'}
        </Button>
        <Button disabled={!canAct || used.size !== 4} onClick={() => onMove({ type: 'solve', expression: expr.replace(/−/g, '-') })}>
          Submit = 24
        </Button>
      </div>
      <Hint className="mt-2">
        {view.skipVotes[opp(me)] && !view.skipVotes[me] ? `${names[opp(me)]} wants to skip these numbers.` : view.last ? (
          view.last.player === null ? `Skipped – one answer was ${view.last.expression}` : (
            <>
              <b style={{ color: P_COLOR[view.last.player] }}>{view.last.player === me ? 'You' : names[view.last.player]}</b> solved {view.last.numbers.join(' ')}: {view.last.expression}
            </>
          )
        ) : 'Use all four numbers exactly once. First correct answer scores.'}
      </Hint>
    </div>
  );
}
