import { Bot, Crown, Pencil } from 'lucide-react';
import { PLAYER_COLORS } from '@shared/constants';
import type { PlayerPublic } from '@shared/types';
import { cn } from '../utils/cn';
import { initials } from '../utils/room';

interface Props {
  player: PlayerPublic | null;
  index: 0 | 1;
  isYou?: boolean;
  active?: boolean;
  score?: number | null;
  subtitle?: string;
  onRename?: () => void;
  align?: 'left' | 'right';
}

export function Avatar({ name, index, size = 'md' }: { name: string; index: 0 | 1; size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'size-8 text-xs' : size === 'lg' ? 'size-14 text-lg sm:size-16 sm:text-xl' : 'size-9 text-xs sm:size-11 sm:text-sm';
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-2xl font-display font-bold text-white shadow-lg', s)}
      style={{ background: `linear-gradient(135deg, ${PLAYER_COLORS[index]}, ${index === 0 ? '#6d28d9' : '#1d4ed8'})` }}
    >
      {initials(name)}
    </span>
  );
}

export function ConnectionDot({ connected }: { connected: boolean }) {
  return (
    <span className="relative inline-flex size-2.5" title={connected ? 'Online' : 'Offline'}>
      {connected && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
      <span className={cn('relative inline-flex size-2.5 rounded-full', connected ? 'bg-emerald-400' : 'bg-slate-500')} />
    </span>
  );
}

export function PlayerBadge({ player, index, isYou, active, score, subtitle, onRename, align = 'left' }: Props) {
  if (!player) {
    return (
      <div className={cn('glass flex min-w-0 flex-1 items-center gap-2 border-dashed p-2 sm:gap-3 sm:p-3', align === 'right' && 'flex-row-reverse text-right')}>
        <span className="grid size-9 shrink-0 place-items-center sm:size-11 rounded-2xl border-2 border-dashed border-white/15 text-slate-500">?</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-400">Waiting…</p>
          <p className="text-xs text-slate-500">Player {index + 1}</p>
        </div>
      </div>
    );
  }
  return (
    <div
      className={cn(
        'glass relative flex min-w-0 flex-1 items-center gap-2 p-2 transition sm:gap-3 sm:p-3',
        align === 'right' && 'flex-row-reverse text-right',
        active && (index === 0 ? 'border-violet-400/70 bg-violet-500/15' : 'border-sky-400/70 bg-sky-500/15'),
      )}
    >
      <Avatar name={player.name} index={index} />
      <div className="min-w-0 flex-1">
        <div className={cn('flex items-center gap-1.5', align === 'right' && 'flex-row-reverse')}>
          <p className="truncate text-[13px] font-semibold text-white sm:text-sm">{player.name}</p>
          {player.isHost && <Crown className="size-3.5 shrink-0 text-amber-300" aria-label="Room creator" />}
          {isYou && onRename && (
            <button onClick={onRename} className="rounded p-0.5 text-slate-400 hover:text-white" aria-label="Change your name">
              <Pencil className="size-3" />
            </button>
          )}
        </div>
        <div className={cn('flex min-w-0 items-center gap-1.5 text-[11px] text-slate-400 sm:text-xs', align === 'right' && 'flex-row-reverse')}>
          {player.isBot ? <Bot className="size-3.5 shrink-0 text-sky-300" aria-label="Computer player" /> : <ConnectionDot connected={player.connected} />}
          <span className="truncate">{subtitle ?? (isYou ? 'You' : player.connected ? 'Online' : 'Offline')}</span>
        </div>
      </div>
      {score !== undefined && score !== null && (
        <span className="font-display text-xl font-bold tabular-nums sm:text-2xl" style={{ color: PLAYER_COLORS[index] }}>
          {score}
        </span>
      )}
    </div>
  );
}
