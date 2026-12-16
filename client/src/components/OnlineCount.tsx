import type { GameType } from '@shared/types';
import { usePresence } from '../contexts/PresenceContext';
import { cn } from '../utils/cn';

const fmt = (n: number) => n.toLocaleString();

/** Site-wide live player count for the header. Shows nothing until real numbers arrive. */
export function GlobalOnline({ className }: { className?: string }) {
  const { counts } = usePresence();
  return (
    <div
      className={cn('flex h-9 items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-3 text-sm font-semibold text-emerald-100', className)}
      role="status"
      aria-live="polite"
      aria-label={counts ? `${fmt(counts.online)} ${counts.online === 1 ? 'player' : 'players'} online` : 'Counting players online'}
      title="Players online right now"
    >
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" />
      </span>
      {counts ? (
        <span className="tabular-nums">
          {fmt(counts.online)}
          <span className="hidden font-normal text-emerald-200/80 min-[360px]:inline"> online</span>
        </span>
      ) : (
        <span className="h-3 w-8 animate-pulse rounded bg-emerald-300/20" />
      )}
    </div>
  );
}

/** Live count for one game (cards, mode screen). */
export function GameOnline({ game, className, long }: { game: GameType; className?: string; long?: boolean }) {
  const { counts } = usePresence();
  if (!counts) return <span className={cn('inline-block h-3 w-14 animate-pulse rounded bg-white/10', className)} />;
  const n = counts.games[game] ?? 0;
  return (
    <span className={cn('inline-flex items-center gap-1 text-[11px] font-medium tabular-nums', n ? 'text-emerald-300' : 'text-slate-500', className)}>
      <span className={cn('size-1.5 rounded-full', n ? 'bg-emerald-400' : 'bg-slate-600')} />
      {fmt(n)} {long ? (n === 1 ? 'player online' : 'players online') : 'online'}
    </span>
  );
}
