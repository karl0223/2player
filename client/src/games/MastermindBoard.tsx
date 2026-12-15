import { Delete, Eye, EyeOff, Lock, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MM_CODE_LENGTH, MM_COLOR_NAMES, MM_COLORS, type MastermindView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import type { BoardProps } from './types';

function Peg({ color, size = 'md', onClick, label }: { color: number | null; size?: 'sm' | 'md' | 'lg'; onClick?: () => void; label?: string }) {
  const s = size === 'sm' ? 'size-6' : size === 'lg' ? 'size-12' : 'size-9';
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      aria-label={label ?? (color === null ? 'Empty slot' : MM_COLOR_NAMES[color])}
      className={cn('shrink-0 rounded-full transition', s, color === null ? 'border-2 border-dashed border-white/15 bg-ink-950/60' : 'shadow-[inset_0_-3px_6px_rgba(0,0,0,0.35)]', onClick && 'hover:scale-105')}
      style={color !== null ? { background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.6), ${MM_COLORS[color]} 55%)` } : undefined}
    />
  );
}

function Feedback({ exact, partial }: { exact: number; partial: number }) {
  const pegs = [...Array(exact).fill('exact'), ...Array(partial).fill('partial'), ...Array(MM_CODE_LENGTH - exact - partial).fill('none')];
  return (
    <div className="grid grid-cols-2 gap-1" title={`${exact} right colour & position, ${partial} right colour wrong position`}>
      {pegs.map((p, i) => (
        <span key={i} className={cn('size-2.5 rounded-full', p === 'exact' && 'bg-white', p === 'partial' && 'border-2 border-amber-300 bg-amber-300/30', p === 'none' && 'bg-white/10')} />
      ))}
    </div>
  );
}

function CodeBuilder({ onSubmit, disabled, cta, icon }: { onSubmit: (code: number[]) => void; disabled: boolean; cta: string; icon: React.ReactNode }) {
  const [code, setCode] = useState<(number | null)[]>(Array(MM_CODE_LENGTH).fill(null));
  const add = (c: number) => {
    const i = code.indexOf(null);
    if (i === -1) return;
    const next = [...code];
    next[i] = c;
    setCode(next);
  };
  const clearAt = (i: number) => setCode(code.map((v, j) => (j === i ? null : v)));
  const complete = code.every((c) => c !== null);
  return (
    <div className="glass p-4">
      <div className="flex items-center justify-center gap-2.5">
        {code.map((c, i) => (
          <Peg key={i} color={c} size="lg" onClick={c !== null ? () => clearAt(i) : undefined} label={c === null ? `Slot ${i + 1} empty` : `Remove ${MM_COLOR_NAMES[c]} from slot ${i + 1}`} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {MM_COLORS.map((_, c) => (
          <Peg key={c} color={c} onClick={disabled ? undefined : () => add(c)} />
        ))}
        <button
          onClick={() => {
            const last = code.map((v, i) => (v !== null ? i : -1)).filter((i) => i >= 0).pop();
            if (last !== undefined) clearAt(last);
          }}
          className="grid size-9 place-items-center rounded-full bg-white/5 text-slate-400 hover:text-white"
          aria-label="Remove last colour"
        >
          <Delete className="size-4" />
        </button>
      </div>
      <Button
        className="mt-4 w-full"
        disabled={disabled || !complete}
        icon={icon}
        onClick={() => {
          onSubmit(code as number[]);
          setCode(Array(MM_CODE_LENGTH).fill(null));
        }}
      >
        {cta}
      </Button>
    </div>
  );
}

export function MastermindBoard({ view, me, names, canAct, onMove }: BoardProps<MastermindView>) {
  const isMaker = view.codemaker === me;
  const myTurn = canAct && view.turn === me;
  const [showSecret, setShowSecret] = useState(true);
  useEffect(() => setShowSecret(true), [view.codemaker]);

  return (
    <div className="mx-auto grid w-full max-w-[720px] gap-4 md:grid-cols-[1fr_280px]">
      {/* Guess history */}
      <div className="glass p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            Guesses <span className="text-slate-500">{view.guesses.length}/{view.maxAttempts}</span>
          </h3>
          <span className="text-xs text-slate-500">
            {isMaker ? 'You are the codemaker' : 'You are the codebreaker'}
          </span>
        </div>
        <ol className="space-y-1.5">
          {Array.from({ length: view.maxAttempts }, (_, i) => {
            const g = view.guesses[i];
            const current = i === view.guesses.length && view.phase === 'guessing' && !view.finished;
            return (
              <li key={i} className={cn('flex items-center gap-3 rounded-xl px-2 py-1.5', current ? 'bg-violet-500/10 ring-1 ring-violet-400/40' : 'bg-white/[0.02]')}>
                <span className="w-5 text-right font-mono text-xs text-slate-500">{i + 1}</span>
                <div className="flex flex-1 gap-1.5">
                  {Array.from({ length: MM_CODE_LENGTH }, (_, j) => (
                    <Peg key={j} color={g ? g.code[j] : null} size="sm" />
                  ))}
                </div>
                {g ? <Feedback exact={g.exact} partial={g.partial} /> : <span className="w-[26px]" />}
              </li>
            );
          })}
        </ol>
        <p className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-white" /> right colour & spot</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full border-2 border-amber-300" /> right colour, wrong spot</span>
        </p>
      </div>

      {/* Controls */}
      <div className="space-y-3">
        <div className="glass p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Secret code</h3>
            {isMaker && view.secret && (
              <button onClick={() => setShowSecret((s) => !s)} className="text-slate-400 hover:text-white" aria-label={showSecret ? 'Hide code' : 'Show code'}>
                {showSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            )}
          </div>
          <div className="mt-3 flex justify-center gap-2">
            {Array.from({ length: MM_CODE_LENGTH }, (_, i) =>
              view.secret && (showSecret || view.finished) ? (
                <Peg key={i} color={view.secret[i]} />
              ) : (
                <span key={i} className="grid size-9 place-items-center rounded-full bg-ink-950/80 text-slate-600">
                  <Lock className="size-3.5" />
                </span>
              ),
            )}
          </div>
          {!isMaker && !view.finished && <p className="mt-2 text-center text-xs text-slate-500">Hidden by {names[view.codemaker]}</p>}
        </div>

        {view.phase === 'setting' && isMaker && (
          <CodeBuilder disabled={!myTurn} cta="Lock in secret" icon={<Lock className="size-4" />} onSubmit={(code) => onMove({ type: 'secret', code })} />
        )}
        {view.phase === 'setting' && !isMaker && (
          <div className="glass p-4 text-center text-sm text-slate-400">{names[view.codemaker]} is choosing a secret code. Get ready to crack it!</div>
        )}
        {view.phase === 'guessing' && !isMaker && !view.finished && (
          <CodeBuilder disabled={!myTurn} cta="Submit guess" icon={<Send className="size-4" />} onSubmit={(code) => onMove({ type: 'guess', code })} />
        )}
        {view.phase === 'guessing' && isMaker && !view.finished && (
          <div className="glass p-4 text-center text-sm text-slate-400">
            {names[view.codebreaker]} has {view.maxAttempts - view.guesses.length} guesses left.
          </div>
        )}
        <p className="text-center text-xs text-slate-500">Roles swap every rematch.</p>
      </div>
    </div>
  );
}
