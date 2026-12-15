import type { GameOptions, GameType } from '@shared/types';
import { cn } from '../utils/cn';

function Segmented<T extends string | number>({ label, value, options, onChange, compact }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; compact?: boolean }) {
  return (
    <div>
      <p className={cn('mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400', compact && 'sr-only')}>{label}</p>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-ink-950/60 p-1" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'min-h-9 rounded-lg px-2 py-1.5 text-sm font-semibold transition',
              value === o.value ? 'bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow' : 'text-slate-400 hover:text-white',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function GameOptionsPicker({ gameType, options, onChange, compact }: { gameType: GameType; options: GameOptions; onChange: (o: GameOptions) => void; compact?: boolean }) {
  if (gameType === 'rock-paper-scissors' || gameType === 'rpsls') {
    return (
      <Segmented
        compact={compact}
        label="Match length"
        value={options.bestOf ?? 3}
        options={[
          { value: 3, label: 'Best of 3' },
          { value: 5, label: 'Best of 5' },
          { value: 10, label: 'Best of 10' },
        ]}
        onChange={(bestOf) => onChange({ bestOf })}
      />
    );
  }
  if (gameType === 'dots-and-boxes' || gameType === 'sos') {
    const labels = gameType === 'sos' ? ['5×5', '6×6', '8×8'] : ['3×3', '4×4', '6×6'];
    return (
      <Segmented
        compact={compact}
        label="Board size"
        value={options.size ?? 'medium'}
        options={[
          { value: 'small', label: labels[0] },
          { value: 'medium', label: labels[1] },
          { value: 'large', label: labels[2] },
        ]}
        onChange={(size) => onChange({ size })}
      />
    );
  }
  return null;
}
