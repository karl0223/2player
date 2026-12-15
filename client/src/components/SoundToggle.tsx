import { Volume2, VolumeX } from 'lucide-react';
import { useSound } from '../contexts/SoundContext';

export function SoundToggle() {
  const { muted, toggleMute } = useSound();
  return (
    <button
      onClick={toggleMute}
      className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
      aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
      title={muted ? 'Unmute sounds' : 'Mute sounds'}
    >
      {muted ? <VolumeX className="size-4.5" /> : <Volume2 className="size-4.5" />}
    </button>
  );
}
