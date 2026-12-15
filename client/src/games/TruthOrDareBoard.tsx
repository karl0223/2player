import { Check, MessageCircleQuestion, Flame, X } from 'lucide-react';
import { TOD_TARGET, type TruthOrDareState } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

export function TruthOrDareBoard({ view, me, names, canAct, onMove }: BoardProps<TruthOrDareState>) {
  const performing = view.performer === me;
  const who = performing ? 'You' : names[view.performer];
  const last = view.history.at(-1);
  return (
    <div className="mx-auto w-full max-w-[520px] text-center">
      <p className="text-xs uppercase tracking-wider text-slate-500">Round {view.round} · first to {TOD_TARGET}</p>
      <p className="mt-1 text-sm">
        <b style={{ color: P_COLOR[view.performer] }}>{who}</b> {performing ? 'are' : 'is'} up
      </p>
      {view.phase === 'choose' ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(['truth', 'dare'] as const).map((k) => (
            <button
              key={k}
              disabled={!canAct || !performing}
              onClick={() => onMove({ type: 'choose', kind: k })}
              className={cn(
                'flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-3xl font-display text-2xl font-black uppercase text-white shadow-xl transition enabled:hover:-translate-y-1 disabled:opacity-50',
                k === 'truth' ? 'bg-gradient-to-br from-sky-500 to-indigo-600' : 'bg-gradient-to-br from-orange-500 to-pink-600',
              )}
            >
              {k === 'truth' ? <MessageCircleQuestion className="size-10" /> : <Flame className="size-10" />}
              {k}
            </button>
          ))}
        </div>
      ) : (
        <div className={cn('mt-4 animate-pop rounded-3xl p-6 text-white shadow-xl', view.prompt?.kind === 'truth' ? 'bg-gradient-to-br from-sky-500 to-indigo-600' : 'bg-gradient-to-br from-orange-500 to-pink-600')}>
          <p className="text-xs font-bold uppercase tracking-[0.3em] opacity-80">{view.prompt?.kind}</p>
          <p className="mt-2 font-display text-xl font-bold leading-snug">{view.prompt?.text}</p>
        </div>
      )}
      {view.phase === 'perform' && !performing && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button size="lg" disabled={!canAct} onClick={() => onMove({ type: 'judge', done: true })} icon={<Check className="size-5" />}>Done!</Button>
          <Button size="lg" variant="secondary" disabled={!canAct} onClick={() => onMove({ type: 'judge', done: false })} icon={<X className="size-5" />}>Skipped</Button>
        </div>
      )}
      <Hint className="mt-3">
        {view.phase === 'perform'
          ? performing
            ? `Do it! Use the chat or your call – ${names[opp(me)]} will judge.`
            : `Did ${names[view.performer]} complete it? You decide.`
          : last
            ? `${last.performer === me ? 'You' : names[last.performer]} ${last.done ? 'completed' : 'skipped'} a ${last.kind}.`
            : performing
              ? 'Pick Truth or Dare.'
              : `${names[view.performer]} is choosing…`}
      </Hint>
    </div>
  );
}
