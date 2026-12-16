import { Bot, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { GAME_META } from '@shared/constants';
import { useMatchmaking } from '../contexts/MatchmakingContext';
import { usePresence } from '../contexts/PresenceContext';
import { Button } from './Button';
import { GameIcon } from './GameIcon';

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Full-screen "Finding an opponent" view, shown wherever the player is while a search runs. */
export function MatchmakingOverlay() {
  const { state, cancel } = useMatchmaking();
  const { counts } = usePresence();
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const searching = state.phase === 'searching';

  useEffect(() => {
    if (!searching) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [searching]);

  useEffect(() => {
    if (!searching) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searching, cancel]);

  if (state.phase !== 'searching') return null;
  const meta = GAME_META[state.gameType];
  const online = counts?.games[state.gameType];
  const inQueue = counts?.searching[state.gameType];

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-ink-950/80 backdrop-blur-md sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="mm-title">
      <div className="card flex w-full animate-fade-up flex-col items-center overflow-y-auto rounded-none px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))] text-center sm:max-w-md sm:rounded-3xl sm:py-8">
        <p id="mm-title" className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
          Finding an opponent
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{meta.name}</h2>

        {/* Radar */}
        <div className="relative my-8 grid size-44 place-items-center sm:size-48" aria-hidden>
          <span className="absolute inset-0 rounded-full border border-violet-400/25" />
          <span className="absolute inset-6 rounded-full border border-violet-400/20" />
          <span className="absolute inset-12 rounded-full border border-violet-400/15" />
          <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/10 [animation-duration:2.2s]" />
          <span className="absolute inset-0 animate-spin rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(167,139,250,0.35)_60deg,transparent_70deg)] [animation-duration:2.4s]" />
          <GameIcon type={state.gameType} className="relative size-16 rounded-2xl shadow-xl shadow-violet-950/50" />
        </div>

        <div className="grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/[0.04] p-3">
            <p className="font-display text-2xl font-bold tabular-nums text-emerald-300">{online === undefined ? '—' : online.toLocaleString()}</p>
            <p className="text-xs text-slate-400">🟢 {online === 1 ? 'player' : 'players'} online</p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] p-3">
            <p className="font-display text-2xl font-bold tabular-nums text-violet-200">{inQueue === undefined ? '—' : inQueue.toLocaleString()}</p>
            <p className="text-xs text-slate-400">searching now (incl. you)</p>
          </div>
        </div>

        <p className="mt-6 flex items-center gap-2 text-sm text-slate-200" aria-live="polite">
          <Search className="size-4 animate-pulse text-violet-300" />
          {state.notice ?? 'Searching for an available opponent…'}
        </p>
        <p className="mt-1 font-mono text-sm tabular-nums text-slate-500">{clock(now - state.since)}</p>
        {inQueue === 1 && <p className="mt-2 max-w-xs text-xs text-slate-500">You’re first in line – you’ll be matched as soon as someone else searches for {meta.name}.</p>}

        <div className="mt-auto w-full space-y-2 pt-8 sm:mt-8 sm:pt-0">
          <Button size="lg" variant="secondary" className="w-full" icon={<X className="size-5" />} onClick={cancel}>
            Cancel search
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            icon={<Bot className="size-4" />}
            onClick={() => {
              cancel();
              navigate(`/play/${state.gameType}?mode=ai`);
            }}
          >
            Play vs AI instead
          </Button>
        </div>
      </div>
    </div>
  );
}
