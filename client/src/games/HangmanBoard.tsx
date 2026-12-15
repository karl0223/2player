import { useState, type FormEvent } from 'react';
import { HANGMAN_MAX_MISSES, HANGMAN_ROUNDS, type HangmanView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const KEYS = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');

function Gallows({ misses }: { misses: number }) {
  const parts = [
    <circle key="h" cx="70" cy="32" r="8" />,
    <line key="b" x1="70" y1="40" x2="70" y2="66" />,
    <line key="la" x1="70" y1="48" x2="58" y2="58" />,
    <line key="ra" x1="70" y1="48" x2="82" y2="58" />,
    <line key="ll" x1="70" y1="66" x2="60" y2="82" />,
    <line key="rl" x1="70" y1="66" x2="80" y2="82" />,
  ];
  return (
    <svg viewBox="0 0 100 95" className="h-28 w-28 shrink-0 sm:h-36 sm:w-36" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" aria-label={`${misses} of ${HANGMAN_MAX_MISSES} misses`}>
      <g className="text-slate-600">
        <line x1="15" y1="90" x2="60" y2="90" />
        <line x1="30" y1="90" x2="30" y2="10" />
        <line x1="30" y1="10" x2="70" y2="10" />
        <line x1="70" y1="10" x2="70" y2="24" />
      </g>
      <g className="text-rose-400">{parts.slice(0, misses)}</g>
    </svg>
  );
}

export function HangmanBoard({ view, me, names, canAct, onMove }: BoardProps<HangmanView>) {
  const myTurn = canAct && view.turn === me;
  const [solve, setSolve] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (solve.trim()) onMove({ type: 'solve', word: solve.trim() });
    setSolve('');
  };
  const prev = view.previous.at(-1);
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <p className="mb-2 text-center text-xs uppercase tracking-wider text-slate-500">
        Word {view.round} of {HANGMAN_ROUNDS} · Category: <b className="text-slate-300">{view.category}</b>
      </p>
      <div className="flex items-center justify-center gap-3">
        <Gallows misses={view.misses} />
        <div className="flex flex-wrap justify-center gap-1.5">
          {view.pattern.map((ch, i) => (
            <span key={i} className="grid h-11 w-8 place-items-end justify-center border-b-4 border-slate-500 pb-1 font-display text-2xl font-bold sm:w-9">
              <span className={ch ? 'animate-pop' : ''}>{ch ?? ''}</span>
            </span>
          ))}
        </div>
      </div>
      <Hint className="my-2">
        {view.lastEvent ? (
          <>
            <b style={{ color: P_COLOR[view.lastEvent.player] }}>{view.lastEvent.player === me ? 'You' : names[view.lastEvent.player]}</b>: {view.lastEvent.text}
          </>
        ) : prev ? (
          `Last word: ${prev.word}`
        ) : (
          `Lives left: ${HANGMAN_MAX_MISSES - view.misses}`
        )}
      </Hint>
      <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
        {KEYS.map((k, i) => {
          const used = view.guessed.includes(k);
          const hit = used && view.pattern.includes(k);
          return (
            <button
              key={k}
              disabled={!myTurn || used}
              onClick={() => onMove({ type: 'letter', letter: k })}
              className={cn(
                'h-11 rounded-lg font-bold transition sm:h-12',
                i === 19 && 'col-start-2',
                used ? (hit ? 'bg-emerald-500/30 text-emerald-200' : 'bg-white/[0.03] text-slate-600 line-through') : 'bg-white/[0.08] hover:bg-white/15 active:scale-95',
              )}
            >
              {k}
            </button>
          );
        })}
      </div>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input className="input h-11 min-w-0 py-2 uppercase" placeholder="Solve the whole word" value={solve} onChange={(e) => setSolve(e.target.value.replace(/[^a-z ]/gi, ''))} disabled={!myTurn} maxLength={20} />
        <Button type="submit" disabled={!myTurn || !solve.trim()} variant="secondary">
          Solve
        </Button>
      </form>
      <Hint className="mt-2">{myTurn ? 'Hits score and keep your turn. A wrong solve costs 2 lives.' : `${names[opp(me)]} is guessing…`}</Hint>
    </div>
  );
}
