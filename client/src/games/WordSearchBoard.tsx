import { useState } from 'react';
import { lineCells, WS_SIZE, type WordSearchView } from '@shared/game-rules';
import type { Cell } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { P_COLOR, P_FILL, type BoardProps } from './types';

export function WordSearchBoard({ view, me, names, canAct, onMove }: BoardProps<WordSearchView>) {
  const [start, setStart] = useState<Cell | null>(null);
  const [hover, setHover] = useState<Cell | null>(null);
  const preview = start && hover ? lineCells(start, hover) ?? [start] : start ? [start] : [];
  const inPreview = (r: number, c: number) => preview.some((x) => x.row === r && x.col === c);
  const foundAt = (r: number, c: number) => view.words.find((w) => w.start && w.end && (lineCells(w.start, w.end) ?? []).some((x) => x.row === r && x.col === c))?.foundBy ?? null;
  const tap = (cell: Cell) => {
    if (!canAct) return;
    if (!start) return setStart(cell);
    if (start.row === cell.row && start.col === cell.col) return setStart(null);
    onMove({ start, end: cell });
    setStart(null);
    setHover(null);
  };
  return (
    <div className="mx-auto grid w-full max-w-[820px] gap-3 md:grid-cols-[1fr_220px]">
      <div className="mx-auto w-full min-w-[280px] max-w-[min(500px,calc(100dvh-300px))]">
        <div className="grid aspect-square select-none gap-[2px] rounded-2xl bg-ink-950/70 p-1.5" style={{ gridTemplateColumns: `repeat(${WS_SIZE}, minmax(0,1fr))` }}>
          {view.grid.map((row, r) =>
            row.map((ch, c) => {
              const owner = foundAt(r, c);
              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => tap({ row: r, col: c })}
                  onPointerEnter={() => start && setHover({ row: r, col: c })}
                  className={cn('grid min-h-0 place-items-center rounded-md font-display text-[clamp(13px,4.2vw,22px)] font-bold transition', inPreview(r, c) ? 'bg-amber-300 text-ink-950' : 'bg-white/[0.05] hover:bg-white/10')}
                  style={owner !== null && !inPreview(r, c) ? { background: P_FILL[owner], color: P_COLOR[owner] } : undefined}
                >
                  {ch}
                </button>
              );
            }),
          )}
        </div>
      </div>
      <div className="glass p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Theme: {view.theme}</p>
        <ul className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
          {view.words.map((w) => (
            <li key={w.word} className={cn('rounded-lg px-2 py-1 font-mono text-sm', w.foundBy !== null ? 'line-through' : 'bg-white/[0.04]')} style={w.foundBy !== null ? { color: P_COLOR[w.foundBy], background: P_FILL[w.foundBy] } : undefined}>
              {w.word}
            </li>
          ))}
        </ul>
      </div>
      <Hint className="md:col-span-2">
        {view.lastFound ? (
          <>
            <b style={{ color: P_COLOR[view.lastFound.player] }}>{view.lastFound.player === me ? 'You' : names[view.lastFound.player]}</b> found {view.lastFound.word}!
          </>
        ) : start ? 'Now tap the last letter of the word.' : 'Tap the first letter of a word, then its last letter.'}
      </Hint>
    </div>
  );
}
