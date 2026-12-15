import { Eraser, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUDOKU_MAX_MISTAKES, type SudokuView } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

export function SudokuRaceBoard({ view, me, names, canAct, onMove }: BoardProps<SudokuView>) {
  const [sel, setSel] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [notes, setNotes] = useState<Record<number, number[]>>({});
  const value = (i: number) => view.puzzle[i] || view.entries[i] || (view.finished && view.solution ? view.solution[i] : 0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sel === null) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 9) enter(n);
      const moves: Record<string, number> = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
      if (moves[e.key] !== undefined) setSel((s) => Math.max(0, Math.min(80, (s ?? 0) + moves[e.key])));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const enter = (n: number) => {
    if (sel === null || value(sel) || !canAct) return;
    if (notesMode) {
      const cur = notes[sel] ?? [];
      setNotes({ ...notes, [sel]: cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n] });
    } else onMove({ index: sel, value: n });
  };
  const selVal = sel !== null ? value(sel) : 0;
  const pct = (p: 0 | 1) => Math.round((view.progress[p] / view.toFill) * 100);
  return (
    <div className="mx-auto w-full max-w-[min(500px,calc(100dvh-230px))] min-w-[290px]">
      <div className="mb-2 grid grid-cols-2 gap-2 text-xs">
        {([me, opp(me)] as const).map((p) => (
          <div key={p}>
            <div className="flex justify-between">
              <span style={{ color: P_COLOR[p] }}>{p === me ? 'You' : names[p]}</span>
              <span className="text-slate-400">{pct(p)}% · {'✕'.repeat(view.mistakes[p])}{'·'.repeat(SUDOKU_MAX_MISTAKES - view.mistakes[p])}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-all" style={{ width: `${pct(p)}%`, background: P_COLOR[p] }} />
            </div>
          </div>
        ))}
      </div>
      <div className="grid aspect-square grid-cols-9 grid-rows-9 overflow-hidden rounded-xl border-2 border-slate-400 bg-slate-400">
        {Array.from({ length: 81 }, (_, i) => {
          const r = Math.floor(i / 9);
          const c = i % 9;
          const v = value(i);
          const given = !!view.puzzle[i];
          const peer = sel !== null && (Math.floor(sel / 9) === r || sel % 9 === c || (Math.floor(sel / 27) === Math.floor(i / 27) && Math.floor((sel % 9) / 3) === Math.floor(c / 3)));
          const mistake = view.lastMistake?.index === i;
          return (
            <button
              key={i}
              onClick={() => setSel(i)}
              className={cn(
                'relative grid min-h-0 min-w-0 place-items-center bg-ink-900 font-display text-[clamp(14px,4.6vw,24px)] leading-none',
                c % 3 === 2 && c !== 8 && 'mr-[2px]',
                r % 3 === 2 && r !== 8 && 'mb-[2px]',
                'm-[0.5px]',
                peer && 'bg-ink-800',
                selVal !== 0 && v === selVal && 'bg-violet-500/30',
                sel === i && 'bg-violet-500/50',
                mistake && 'bg-rose-500/40',
              )}
              aria-label={`Row ${r + 1}, column ${c + 1}${v ? `: ${v}` : ''}`}
            >
              {v ? (
                <span className={given ? 'font-bold text-slate-100' : 'text-violet-300'}>{v}</span>
              ) : (
                notes[i]?.length ? (
                  <span className="grid size-full grid-cols-3 p-[1px] text-[clamp(6px,1.6vw,9px)] leading-none text-slate-400">
                    {Array.from({ length: 9 }, (_, k) => <span key={k} className="grid place-items-center">{notes[i].includes(k + 1) ? k + 1 : ''}</span>)}
                  </span>
                ) : null
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-9 gap-1">
        {Array.from({ length: 9 }, (_, k) => (
          <button key={k} disabled={!canAct} onClick={() => enter(k + 1)} className="h-12 rounded-lg bg-white/[0.08] font-display text-xl font-bold hover:bg-white/15 active:scale-95">
            {k + 1}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-center gap-2">
        <button onClick={() => setNotesMode((m) => !m)} className={cn('flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm', notesMode ? 'bg-violet-500/30 text-white' : 'bg-white/[0.06] text-slate-300')}>
          <Pencil className="size-4" /> Notes {notesMode ? 'on' : 'off'}
        </button>
        <button onClick={() => sel !== null && setNotes({ ...notes, [sel]: [] })} className="flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-2 text-sm text-slate-300">
          <Eraser className="size-4" /> Clear notes
        </button>
      </div>
      <Hint className="mt-2">{view.lastMistake ? `Wrong number! ${SUDOKU_MAX_MISTAKES - view.mistakes[me]} mistakes left.` : 'Tap a cell, then a number. Your rival can’t see your grid.'}</Hint>
    </div>
  );
}
