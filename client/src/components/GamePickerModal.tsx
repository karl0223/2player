import { useState } from 'react';
import { GAMES } from '@shared/constants';
import type { GameOptions, GameType } from '@shared/types';
import { cn } from '../utils/cn';
import { Button } from './Button';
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
  return (
    <Modal open={open} onClose={onClose} title="Choose the next game" wide>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {GAMES.map((g) => (
          <button
            key={g.type}
            onClick={() => {
              setSelected(g.type);
              setOptions({});
            }}
            className={cn(
              'flex flex-col items-center gap-2 rounded-2xl border p-3 text-center text-xs font-semibold transition',
              selected === g.type ? 'border-violet-400/70 bg-violet-500/15 text-white' : 'border-white/5 bg-white/[0.03] text-slate-300 hover:border-white/15',
            )}
          >
            <GameIcon type={g.type} size="sm" />
            {g.name}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <GameOptionsPicker gameType={selected} options={options} onChange={setOptions} />
      </div>
      <Button
        className="mt-5 w-full"
        size="lg"
        onClick={() => {
          onPick(selected, options);
          onClose();
        }}
      >
        Start {GAMES.find((g) => g.type === selected)?.name}
      </Button>
    </Modal>
  );
}
