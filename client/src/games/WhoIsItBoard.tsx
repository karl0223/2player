import { useState } from 'react';
import { CHARACTERS, QUESTIONS, type Character, type WhoIsItView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint, Panel } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const SKIN = ['#f5d0b5', '#e0ac85', '#b9805a', '#7a4e33'];
const HAIR: Record<string, string> = { black: '#1f1b18', brown: '#6b3f1f', blonde: '#f2c94c', red: '#c2410c', gray: '#9ca3af', bald: 'transparent' };
const EYES: Record<string, string> = { brown: '#4a2b13', blue: '#2563eb', green: '#16a34a' };

/** Simple generated portrait from the character's attributes. */
export function Face({ c, className }: { c: Character; className?: string }) {
  return (
    <svg viewBox="0 0 60 64" className={className} aria-hidden>
      <rect width="60" height="64" rx="8" fill="#c7d2fe" opacity="0.18" />
      <path d="M10 64c2-12 10-17 20-17s18 5 20 17z" fill={['#7c3aed', '#0ea5e9', '#f97316', '#10b981'][c.id % 4]} />
      {c.hair !== 'bald' && <path d="M14 30c-2-14 6-22 16-22s18 8 16 22c-3-7-9-11-16-11s-13 4-16 11z" fill={HAIR[c.hair]} />}
      <ellipse cx="30" cy="31" rx="13" ry="15" fill={SKIN[c.skin]} />
      {c.hair !== 'bald' && <path d="M17 26c3-8 8-11 13-11s10 3 13 11c-4-4-8-5-13-5s-9 1-13 5z" fill={HAIR[c.hair]} />}
      <circle cx="25" cy="30" r="1.8" fill={EYES[c.eyes]} />
      <circle cx="35" cy="30" r="1.8" fill={EYES[c.eyes]} />
      {c.glasses && (
        <g fill="none" stroke="#111827" strokeWidth="1.2">
          <circle cx="25" cy="30" r="4" />
          <circle cx="35" cy="30" r="4" />
          <line x1="29" y1="30" x2="31" y2="30" />
        </g>
      )}
      {c.smiling ? <path d="M25 38q5 4 10 0" stroke="#7f1d1d" strokeWidth="1.4" fill="none" strokeLinecap="round" /> : <line x1="26" y1="38.5" x2="34" y2="38.5" stroke="#7f1d1d" strokeWidth="1.4" strokeLinecap="round" />}
      {c.beard && <path d="M18 35c1 9 6 12 12 12s11-3 12-12c-3 4-7 5-12 5s-9-1-12-5z" fill={c.hair === 'bald' ? '#57534e' : HAIR[c.hair]} opacity="0.9" />}
      {c.earrings && (
        <g fill="#fbbf24">
          <circle cx="16.5" cy="36" r="1.5" />
          <circle cx="43.5" cy="36" r="1.5" />
        </g>
      )}
      {c.hat && <path d="M12 20h36l-4-10H16z M8 20h44v3H8z" fill="#dc2626" />}
    </svg>
  );
}

export function WhoIsItBoard({ view, me, names, canAct, onMove }: BoardProps<WhoIsItView>) {
  const myTurn = canAct && view.turn === me;
  const [guessing, setGuessing] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);
  const eliminated = new Set(view.eliminated[me]);
  const mySecret = view.secrets[me];
  const asked = new Set(view.log.filter((l) => l.player === me).map((l) => l.question));
  const remaining = CHARACTERS.filter((c) => !eliminated.has(c.id)).length;
  const lastAnswer = [...view.log].reverse()[0];
  return (
    <div className="mx-auto grid w-full max-w-[880px] gap-3 md:grid-cols-[1fr_260px]">
      <div>
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <span>{remaining} candidates left</span>
          <Button size="sm" variant={guessing ? 'primary' : 'secondary'} disabled={!myTurn} onClick={() => setGuessing((g) => !g)}>
            {guessing ? 'Cancel guess' : 'Make a guess'}
          </Button>
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 sm:gap-2">
          {CHARACTERS.map((c) => {
            const out = eliminated.has(c.id);
            return (
              <button
                key={c.id}
                disabled={!guessing || !myTurn}
                onClick={() => setConfirm(c.id)}
                className={cn('relative overflow-hidden rounded-xl border border-white/10 bg-ink-800/80 p-1 text-center transition', out && 'opacity-25 grayscale', guessing && !out && 'hover:ring-2 hover:ring-amber-300')}
                aria-label={`${c.name}${out ? ' (ruled out)' : ''}`}
              >
                <Face c={c} className="w-full" />
                <span className="block truncate text-[11px] font-semibold">{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="space-y-3">
        {mySecret !== null && (
          <Panel className="flex items-center gap-3">
            <Face c={CHARACTERS[mySecret]} className="w-14 shrink-0" />
            <div>
              <p className="text-xs text-slate-400">Your secret person</p>
              <p className="font-display text-lg font-bold">{CHARACTERS[mySecret].name}</p>
            </div>
          </Panel>
        )}
        <Panel>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Ask a question</p>
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
            {QUESTIONS.map((q) => (
              <button
                key={q.id}
                disabled={!myTurn || asked.has(q.id) || guessing}
                onClick={() => onMove({ type: 'ask', question: q.id })}
                className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-left text-xs transition hover:bg-white/15 disabled:opacity-35"
              >
                {q.text.replace('Does your person ', '').replace('Is your person ', '').replace('?', '')}?
              </button>
            ))}
          </div>
        </Panel>
        <Hint>
          {lastAnswer ? (
            <>
              <b style={{ color: P_COLOR[lastAnswer.player] }}>{lastAnswer.player === me ? 'You' : names[lastAnswer.player]}</b> asked “{QUESTIONS.find((q) => q.id === lastAnswer.question)?.text}” – <b>{lastAnswer.answer ? 'Yes' : 'No'}</b>
            </>
          ) : myTurn ? (
            'Ask a question – non-matching faces flip down automatically.'
          ) : (
            `${names[opp(me)]} is thinking…`
          )}
        </Hint>
      </div>
      {confirm !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/70 p-4 backdrop-blur-sm" onClick={() => setConfirm(null)}>
          <div className="card w-full max-w-xs p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <Face c={CHARACTERS[confirm]} className="mx-auto w-24" />
            <p className="mt-2 font-display text-lg font-bold">Is it {CHARACTERS[confirm].name}?</p>
            <p className="text-xs text-rose-300">A wrong guess loses the match!</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                onClick={() => {
                  onMove({ type: 'guess', character: confirm });
                  setConfirm(null);
                  setGuessing(false);
                }}
              >
                Guess
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
