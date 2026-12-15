import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

export type SoundName = 'click' | 'move' | 'opponent' | 'score' | 'win' | 'lose' | 'draw' | 'join' | 'leave' | 'error' | 'chat';

interface SoundState {
  muted: boolean;
  toggleMute: () => void;
  play: (name: SoundName) => void;
}

const SoundContext = createContext<SoundState | null>(null);
const MUTE_KEY = 'duoplay:muted';

/** Notes: [frequency Hz, start offset s, duration s] */
const PATCHES: Record<SoundName, { wave: OscillatorType; notes: [number, number, number][]; gain: number }> = {
  click: { wave: 'triangle', notes: [[660, 0, 0.05]], gain: 0.08 },
  move: { wave: 'triangle', notes: [[520, 0, 0.07], [780, 0.05, 0.08]], gain: 0.1 },
  opponent: { wave: 'sine', notes: [[440, 0, 0.08], [330, 0.06, 0.1]], gain: 0.1 },
  score: { wave: 'square', notes: [[660, 0, 0.07], [880, 0.07, 0.07], [1100, 0.14, 0.1]], gain: 0.05 },
  win: { wave: 'triangle', notes: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1046, 0.36, 0.3]], gain: 0.12 },
  lose: { wave: 'sine', notes: [[392, 0, 0.18], [330, 0.18, 0.18], [262, 0.36, 0.35]], gain: 0.12 },
  draw: { wave: 'sine', notes: [[440, 0, 0.15], [440, 0.2, 0.15]], gain: 0.1 },
  join: { wave: 'triangle', notes: [[587, 0, 0.1], [880, 0.1, 0.15]], gain: 0.1 },
  leave: { wave: 'sine', notes: [[600, 0, 0.1], [400, 0.1, 0.15]], gain: 0.08 },
  error: { wave: 'sawtooth', notes: [[180, 0, 0.12]], gain: 0.05 },
  chat: { wave: 'sine', notes: [[988, 0, 0.06], [1319, 0.06, 0.09]], gain: 0.07 },
};

/** Synthesised sound effects with WebAudio – no audio files to download. */
export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const ctxRef = useRef<AudioContext | null>(null);

  const play = useCallback(
    (name: SoundName) => {
      if (muted) return;
      try {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        ctxRef.current ??= new Ctx();
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        const patch = PATCHES[name];
        const t0 = ctx.currentTime + 0.01;
        for (const [freq, offset, dur] of patch.notes) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = patch.wave;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0, t0 + offset);
          gain.gain.linearRampToValueAtTime(patch.gain, t0 + offset + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t0 + offset);
          osc.stop(t0 + offset + dur + 0.02);
        }
      } catch {
        /* audio is best-effort */
      }
    },
    [muted],
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      try {
        localStorage.setItem(MUTE_KEY, m ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !m;
    });
  }, []);

  return <SoundContext.Provider value={{ muted, toggleMute, play }}>{children}</SoundContext.Provider>;
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside <SoundProvider>');
  return ctx;
}
