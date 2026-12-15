import { useState } from 'react';
import type { SosLetter, SosState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { P_COLOR, type BoardProps } from './types';

export function SosBoard({ view, me, canAct, onMove }: BoardProps<SosState>) {
  const myTurn = canAct && view.turn === me;
  const [letter, setLetter] = useState<SosLetter>('S');
  const n = view.size;

  return (
    <div className="mx-auto w-full max-w-[min(520px,calc(100dvh-280px))] min-w-[280px]">
      <div className="mb-3 flex items-center justify-center gap-3">
        <span className="text-sm text-slate-400">Place:</span>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-ink-950/60 p-1">
          {(['S', 'O'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLetter(l)}
              aria-pressed={letter === l}
              className={cn(
                'w-14 rounded-lg py-1.5 font-display text-xl font-bold transition',
                letter === l ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-ink-950 shadow' : 'text-slate-400 hover:text-white',
              )}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="relative rounded-3xl bg-ink-950/60 p-2 sm:p-3">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {view.board.map((row, r) =>
            row.map((cell, c) => {
              const owner = view.owners[r][c];
              const last = view.lastMove?.row === r && view.lastMove?.col === c;
              return (
                <div key={`${r}-${c}`} className="p-0.5 sm:p-[3px]">
                <button
                  disabled={!myTurn || cell !== null}
                  onClick={() => onMove({ row: r, col: c, letter })}
                  aria-label={`Row ${r + 1}, column ${c + 1}${cell ? `, ${cell}` : ''}`}
                  className={cn(
                    'group relative grid aspect-square w-full place-items-center overflow-hidden rounded-md border font-display text-[clamp(0.8rem,4.5vw,1.5rem)] font-bold leading-none transition sm:rounded-xl',
                    cell ? 'border-white/[0.05] bg-ink-800/80' : 'border-white/[0.05] bg-ink-800/40',
                    myTurn && !cell && 'hover:border-amber-300/40 hover:bg-amber-300/10',
                    last && 'ring-2 ring-white/30',
                  )}
                >
                  {cell ? (
                    <span className={last ? 'animate-pop' : undefined} style={{ color: owner !== null ? P_COLOR[owner] : undefined }}>
                      {cell}
                    </span>
                  ) : (
                    myTurn && <span className="text-white/0 transition group-hover:text-white/30">{letter}</span>
                  )}
                </button>
                </div>
              );
            }),
          )}
        </div>
        {/* SOS strike-through lines */}
        <svg
          viewBox={`0 0 ${n} ${n}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-2 top-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] sm:left-3 sm:top-3 sm:h-[calc(100%-1.5rem)] sm:w-[calc(100%-1.5rem)]"
        >
          {view.lines.map((l, i) => (
            <line
              key={i}
              x1={l.from.col + 0.5}
              y1={l.from.row + 0.5}
              x2={l.to.col + 0.5}
              y2={l.to.row + 0.5}
              stroke={P_COLOR[l.player]}
              strokeOpacity={0.75}
              strokeWidth={5}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
