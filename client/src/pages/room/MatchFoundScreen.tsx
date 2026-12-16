import { Check, Shuffle, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { GAME_META, PLAYER_COLORS } from '@shared/constants';
import type { PlayerIndex, RoomSnapshot } from '@shared/types';
import { Button } from '../../components/Button';
import { ConnectionDot } from '../../components/PlayerBadge';
import { GameIcon } from '../../components/GameIcon';
import { useSound } from '../../contexts/SoundContext';
import { cn } from '../../utils/cn';
import type { RoomActions } from './types';

/**
 * Random matchmaking: both players confirm they're ready, then a short server-timed
 * countdown starts the game. Declining (or leaving) returns the other player to the queue.
 */
export function MatchFoundScreen({ snapshot, actions }: { snapshot: RoomSnapshot; actions: RoomActions }) {
  const navigate = useNavigate();
  const { play } = useSound();
  const me = snapshot.you!;
  const opp = (1 - me) as PlayerIndex;
  const meta = GAME_META[snapshot.gameType];
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  // Deadlines are re-based on this device's clock when each update arrives (phones' clocks drift).
  const deadlines = useMemo(() => {
    const at = Date.now();
    return {
      start: snapshot.startsInMs === null ? null : at + snapshot.startsInMs,
      ready: snapshot.readyInMs === null ? null : at + snapshot.readyInMs,
    };
  }, [snapshot]);
  const startsIn = deadlines.start === null ? null : Math.min(3, Math.max(1, Math.ceil((deadlines.start - now) / 1000)));
  const readyLeft = deadlines.ready === null ? null : Math.max(0, Math.ceil((deadlines.ready - now) / 1000));
  const iAmReady = !!snapshot.players[me]?.ready;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (startsIn !== null && startsIn > 0) play('click');
  }, [startsIn, play]);

  const decline = async () => {
    setBusy(true);
    await actions.decline();
    navigate(`/play/${snapshot.gameType}`);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="card w-full max-w-md animate-pop p-6 text-center sm:p-8" role="dialog" aria-labelledby="mf-title">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
          <Shuffle className="size-3.5" /> Random match
        </p>
        <h1 id="mf-title" className="mt-3 font-display text-3xl font-bold sm:text-4xl">
          Match found!
        </h1>
        <p className="mt-2 flex items-center justify-center gap-2 text-sm text-slate-300">
          <GameIcon type={snapshot.gameType} size="sm" /> {meta.name}
        </p>

        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {([me, opp] as PlayerIndex[]).map((i, k) => {
            const p = snapshot.players[i];
            return [
              k === 1 && (
                <span key="vs" className="font-display text-sm font-bold text-slate-500">
                  VS
                </span>
              ),
              <div key={i} className={cn('min-w-0 rounded-2xl border p-3', p?.ready ? 'border-emerald-400/40 bg-emerald-400/[0.07]' : 'border-white/[0.07] bg-white/[0.03]')}>
                <div className="mx-auto grid size-12 place-items-center rounded-full font-display text-lg font-bold text-white" style={{ background: PLAYER_COLORS[i] }}>
                  {(p?.name ?? '?').slice(0, 1).toUpperCase()}
                </div>
                <p className="mt-2 truncate font-semibold">{p?.name ?? '…'}</p>
                <p className="text-[11px] text-slate-400">{i === me ? 'You' : 'Opponent'}</p>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-300">
                  <ConnectionDot connected={!!p?.connected} /> {p?.connected ? 'Connected' : 'Reconnecting…'}
                </p>
                <p className={cn('mt-1 flex items-center justify-center gap-1 text-xs font-semibold', p?.ready ? 'text-emerald-300' : 'text-slate-500')}>
                  {p?.ready ? <Check className="size-3.5" /> : <span className="size-1.5 animate-pulse rounded-full bg-slate-500" />}
                  {p?.ready ? 'Ready' : 'Not ready'}
                </p>
              </div>,
            ];
          })}
        </div>

        <div className="mt-6 min-h-[5.5rem]" aria-live="assertive">
          {startsIn !== null ? (
            <>
              <p className="text-sm text-slate-400">Starting in</p>
              <p key={startsIn} className="animate-pop font-display text-6xl font-bold tabular-nums text-white">
                {startsIn}
              </p>
            </>
          ) : (
            <p className="pt-3 text-sm text-slate-300">
              {iAmReady ? `Waiting for ${snapshot.players[opp]?.name ?? 'your opponent'} to get ready…` : 'Ready to play?'}
              {readyLeft !== null && <span className="mt-1 block text-xs tabular-nums text-slate-500">{readyLeft}s to confirm</span>}
            </p>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <Button
            size="lg"
            className="w-full"
            variant={iAmReady ? 'secondary' : 'primary'}
            icon={<Check className="size-5" />}
            disabled={busy}
            onClick={() => {
              play('click');
              void actions.setReady(!iAmReady);
            }}
          >
            {iAmReady ? 'Ready ✓ (tap to undo)' : 'I’m ready'}
          </Button>
          <Button variant="ghost" className="w-full" icon={<X className="size-4" />} disabled={busy} onClick={decline}>
            Decline
          </Button>
        </div>
      </div>
    </div>
  );
}
