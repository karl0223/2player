import { BrainCircuit, Circle, CircleDot, Gem, Grid3x3, Hash, Scissors, Ship, Type, Volleyball, type LucideIcon } from 'lucide-react';
import { GAME_META } from '@shared/constants';
import type { GameType } from '@shared/types';
import { cn } from '../utils/cn';

const ICONS: Record<string, LucideIcon> = { BrainCircuit, Circle, CircleDot, Gem, Grid3x3, Hash, Scissors, Ship, Type, Volleyball };

export function GameIcon({ type, className, size = 'md' }: { type: GameType; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const meta = GAME_META[type];
  const Icon = ICONS[meta.icon] ?? Hash;
  const box = size === 'sm' ? 'size-9 rounded-xl' : size === 'lg' ? 'size-16 rounded-2xl' : 'size-12 rounded-2xl';
  const icon = size === 'sm' ? 'size-4.5' : size === 'lg' ? 'size-8' : 'size-6';
  return (
    <span className={cn('grid shrink-0 place-items-center bg-gradient-to-br text-white shadow-lg shadow-black/30', meta.accent, box, className)}>
      <Icon className={icon} strokeWidth={2.2} />
    </span>
  );
}
