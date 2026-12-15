import { useEffect } from 'react';
import type { Dir, Duel2048State } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint, useSwipe } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const TILE: Record<number, string> = {
  2: 'bg-slate-200 text-slate-800', 4: 'bg-amber-100 text-slate-800', 8: 'bg-orange-300 text-white', 16: 'bg-orange-400 text-white',
  32: 'bg-orange-500 text-white', 64: 'bg-red-500 text-white', 128: 'bg-yellow-300 text-slate-900', 256: 'bg-yellow-400 text-slate-900',
  512: 'bg-yellow-500 text-white', 1024: 'bg-amber-500 text-white', 2048: 'bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white',
};

function Grid({ board, small, spawn }: { board: number[]; small?: boolean; spawn: number | null }) {
  return (
    <div className={cn('grid aspect-square grid-cols-4 grid-rows-4 rounded-xl bg-ink-950/70', small ? 'gap-1 p-1' : 'gap-2 p-2')}>
      {board.map((v, i) => (
        <div
          key={i}
          className={cn(
            'grid min-h-0 place-items-center rounded-lg font-display font-black leading-none',
            v ? TILE[v] ?? 'bg-violet-700 text-white' : 'bg-white/[0.05]',
            small ? 'text-[clamp(8px,2.4vw,14px)]' : v >= 1024 ? 'text-[clamp(16px,6vw,30px)]' : 'text-[clamp(20px,8vw,38px)]',
            spawn === i && 'animate-pop',
          )}
        >
          {v || ''}
        </div>
      ))}
    </div>
  );
}

export function Duel2048Board({ view, me, names, canAct, onMove }: BoardProps<Duel2048State>) {
  const o = opp(me);
  const move = (dir: Dir) => canAct && !view.stuck[me] && onMove({ dir });
  const swipe = useSwipe(move, 20);
  useEffect(() => {
    const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea')) return;
      if (map[e.key]) {
        e.preventDefault();
        move(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const secs = Math.ceil(view.remainingMs / 1000);
  return (
    <div className="mx-auto w-full max-w-[720px]">
      <p className={cn('mb-2 text-center font-display text-2xl font-bold tabular-nums', secs <= 20 && 'text-rose-300')}>
        {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
      </p>
      <div className="grid grid-cols-[1fr_32%] items-start gap-3 sm:grid-cols-[1fr_38%]">
        <div className="touch-none" {...swipe}>
          <p className="mb-1 text-sm font-semibold" style={{ color: P_COLOR[me] }}>You · {view.scores[me]}</p>
          <Grid board={view.boards[me]} spawn={view.lastSpawn[me]} />
          {view.stuck[me] && <p className="mt-1 text-center text-xs text-rose-300">No moves left – your score is locked.</p>}
        </div>
        <div className="opacity-90">
          <p className="mb-1 truncate text-sm font-semibold" style={{ color: P_COLOR[o] }}>{names[o]} · {view.scores[o]}</p>
          <Grid board={view.boards[o]} small spawn={null} />
        </div>
      </div>
      <Hint className="mt-2">Swipe on your board (or use arrow keys / WASD). Reach 2048 to win instantly.</Hint>
    </div>
  );
}
