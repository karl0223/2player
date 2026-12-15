import { useState } from 'react';
import { GAME_META } from '@shared/constants';
import type { GameOptions, GameType } from '@shared/types';
import { cn } from '../utils/cn';
import { Button } from './Button';
import { GameFilterBar, useGameFilter } from './GameFilter';
import { GameIcon } from './GameIcon';
import { GameOptionsPicker } from './GameOptionsPicker';
import { Modal } from './Modal';

export function GamePickerModal({
  open,
  onClose,
  current,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  current: GameType;
  onPick: (type: GameType, options: GameOptions) => void;
}) {
  const [selected, setSelected] = useState<GameType>(current);
  const [options, setOptions] = useState<GameOptions>({});
  const filter = useGameFilter();
  return (
    <Modal open={open} onClose={onClose} title="Choose the next game" wide>
      <GameFilterBar {...filter} idPrefix="picker" />
      <div className="mt-3 grid max-h-[42dvh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-5">
        {filter.results.map((g) => (
          <button
            key={g.type}
            onClick={() => {
              setSelected(g.type);
              setOptions({});
            }}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center text-[11px] font-semibold leading-tight transition sm:text-xs',
              selected === g.type ? 'border-violet-400/70 bg-violet-500/15 text-white' : 'border-white/5 bg-white/[0.03] text-slate-300 hover:border-white/15',
            )}
          >
            <GameIcon type={g.type} size="sm" />
            {g.name}
          </button>
        ))}
        {!filter.results.length && <p className="col-span-full py-6 text-center text-sm text-slate-500">No games match your search.</p>}
      </div>
      <div className="mt-4">
        <GameOptionsPicker gameType={selected} options={options} onChange={setOptions} />
      </div>
      <Button
        className="mt-4 w-full"
        size="lg"
        onClick={() => {
          onPick(selected, options);
          onClose();
        }}
      >
        Start {GAME_META[selected].name}
      </Button>
    </Modal>
  );
}
