import { Delete, Lock, Send } from 'lucide-react';
import { useState } from 'react';
import { CB_LENGTH, CB_MAX_GUESSES, type CodebreakerView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint, Panel } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

function Keypad({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled: boolean }) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {'1234567890'.split('').map((d) => (
        <button
          key={d}
          disabled={disabled || value.includes(d) || value.length >= CB_LENGTH}
          onClick={() => onChange(value + d)}
          className="h-12 rounded-xl bg-white/[0.08] font-display text-xl font-bold transition hover:bg-white/15 active:scale-95 disabled:opacity-30"
        >
          {d}
        </button>
      ))}
    </div>
  );
}

function Slots({ value }: { value: string }) {
  return (
    <div className="flex justify-center gap-2">
      {Array.from({ length: CB_LENGTH }, (_, i) => (
        <span key={i} className={cn('grid h-14 w-12 place-items-center rounded-xl border-2 font-display text-2xl font-bold', value[i] ? 'border-violet-400 bg-violet-500/15' : 'border-dashed border-white/15')}>
          {value[i] ?? ''}
        </span>
      ))}
    </div>
  );
}

export function CodebreakerBoard({ view, me, names, canAct, onMove }: BoardProps<CodebreakerView>) {
  const [code, setCode] = useState('');
  const o = opp(me);
  const setting = view.phase === 'setting';
  const myTurn = canAct && !setting && view.turn === me;
  const canEnter = setting ? canAct && !view.ready[me] : myTurn;
  const submit = () => {
    onMove({ type: setting ? 'secret' : 'guess', code });
    setCode('');
  };
  const list = (p: 0 | 1) => (
    <Panel>
      <p className="mb-2 text-xs font-semibold" style={{ color: P_COLOR[p] }}>
        {p === me ? 'Your guesses' : `${names[p]}’s guesses`} ({view.guesses[p].length}/{CB_MAX_GUESSES})
      </p>
      <ol className="space-y-1">
        {view.guesses[p].map((g, i) => (
          <li key={i} className="flex items-center justify-between rounded-lg bg-white/[0.04] px-2 py-1 font-mono text-sm">
            <span className="tracking-[0.3em]">{g.code}</span>
            <span className="text-xs">
              <b className="text-emerald-300">{g.bulls}🐂</b> <b className="text-amber-300">{g.cows}🐄</b>
            </span>
          </li>
        ))}
        {!view.guesses[p].length && <li className="text-xs text-slate-500">No guesses yet</li>}
      </ol>
    </Panel>
  );
  return (
    <div className="mx-auto grid w-full max-w-[760px] gap-3 md:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <Panel className="space-y-3">
          <p className="text-center text-sm text-slate-300">
            {setting ? (view.ready[me] ? `Code locked in – waiting for ${names[o]}…` : 'Choose your secret code (4 different digits)') : myTurn ? `Guess ${names[o]}’s code` : `${names[o]} is guessing…`}
          </p>
          <Slots value={code} />
          <Keypad value={code} onChange={setCode} disabled={!canEnter} />
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="secondary" disabled={!code} onClick={() => setCode(code.slice(0, -1))} icon={<Delete className="size-4" />} aria-label="Delete digit" />
            <Button disabled={!canEnter || code.length !== CB_LENGTH} onClick={submit} icon={setting ? <Lock className="size-4" /> : <Send className="size-4" />}>
              {setting ? 'Lock in code' : 'Submit guess'}
            </Button>
          </div>
        </Panel>
        {view.secrets[me] && <p className="text-center text-xs text-slate-500">Your code: <span className="font-mono tracking-[0.3em] text-slate-300">{view.secrets[me]}</span></p>}
        {view.crackedBy !== null && !view.finished && <Hint className="text-amber-300">{view.crackedBy === me ? `You cracked it! ${names[o]} gets one last guess to tie.` : `${names[o]} cracked your code – last chance to tie!`}</Hint>}
      </div>
      <div className="space-y-3">
        {list(me)}
        {list(o)}
        <p className="text-center text-[11px] text-slate-500">🐂 bull = right digit, right place · 🐄 cow = right digit, wrong place</p>
      </div>
    </div>
  );
}
