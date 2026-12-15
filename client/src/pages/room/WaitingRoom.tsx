import { Check, Hourglass, LogOut, Play } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { GAME_META } from '@shared/constants';
import type { RoomSnapshot } from '@shared/types';
import { Button } from '../../components/Button';
import { ChatCard } from '../../components/ChatPanel';
import { useSocket } from '../../contexts/SocketContext';
import { GameIcon } from '../../components/GameIcon';
import { GamePickerModal } from '../../components/GamePickerModal';
import { MatchHistory } from '../../components/MatchHistory';
import { Avatar, ConnectionDot } from '../../components/PlayerBadge';
import { PageShell } from '../PageShell';
import { InvitePanel } from './InvitePanel';
import type { RoomActions } from './types';

function Seat({ snapshot, index }: { snapshot: RoomSnapshot; index: 0 | 1 }) {
  const p = snapshot.players[index];
  if (!p) {
    return (
      <div className="flex flex-1 flex-row items-center gap-3 rounded-3xl border-2 border-dashed border-white/10 p-4 text-left sm:flex-col sm:p-6 sm:text-center">
        <div className="relative grid size-14 shrink-0 place-items-center sm:size-16">
          <span className="absolute inset-0 animate-ping rounded-2xl bg-sky-400/20" />
          <span className="relative grid size-14 place-items-center sm:size-16 rounded-2xl bg-white/5 text-slate-500">
            <Hourglass className="size-6 animate-[spin_3s_linear_infinite]" />
          </span>
        </div>
        <div>
          <p className="font-semibold text-slate-300">Waiting for Player 2…</p>
          <p className="text-xs text-slate-500">Share the link with a friend</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-1 animate-fade-up flex-row items-center gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4 text-left sm:flex-col sm:p-6 sm:text-center">
      <Avatar name={p.name} index={index} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg font-bold">
          {p.name} {snapshot.you === index && <span className="text-sm font-normal text-slate-400">(you)</span>}
        </p>
        <p className="flex items-center gap-1.5 text-xs text-slate-400 sm:justify-center">
          <ConnectionDot connected={p.connected} /> Player {index + 1} {p.isHost && '· Host'}
        </p>
      </div>
      <span
        className={`chip ${p.ready ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200' : 'text-slate-400'}`}
      >
        {p.ready ? <><Check className="size-3.5" /> Ready</> : 'Not ready'}
      </span>
    </div>
  );
}

export function WaitingRoom({ snapshot, actions }: { snapshot: RoomSnapshot; actions: RoomActions }) {
  const navigate = useNavigate();
  const meta = GAME_META[snapshot.gameType];
  const isHost = snapshot.you === 0;
  const me = snapshot.you !== null ? snapshot.players[snapshot.you] : null;
  const [picker, setPicker] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { connected } = useSocket();

  const leave = async () => {
    if (isHost && !window.confirm('Cancel this room? The invitation link will stop working.')) return;
    setLeaving(true);
    await actions.leave();
    navigate('/');
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-3xl pt-4 sm:pt-8">
        <div className="card animate-fade-up p-4 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <GameIcon type={snapshot.gameType} size="lg" className="size-12 sm:size-16" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Waiting room</p>
                <h1 className="font-display text-2xl font-bold sm:text-3xl">{meta.name}</h1>
                {snapshot.options.bestOf && <p className="text-sm text-slate-400">Best of {snapshot.options.bestOf}</p>}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Room ID</p>
              <p className="font-mono text-xl font-bold tracking-[0.2em] text-gradient sm:text-2xl">{snapshot.code}</p>
            </div>
          </div>

          <div className="mt-6">
            <InvitePanel code={snapshot.code} gameType={snapshot.gameType} />
          </div>

          <div className="mt-5 flex flex-col items-stretch gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-3">
            <Seat snapshot={snapshot} index={0} />
            <span className="self-center font-display text-sm font-bold text-slate-600 sm:text-lg">VS</span>
            <Seat snapshot={snapshot} index={1} />
          </div>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            {me && (
              <Button
                size="lg"
                className="flex-1"
                variant={me.ready ? 'secondary' : 'primary'}
                icon={me.ready ? <Check className="size-5" /> : <Play className="size-5" />}
                onClick={() => actions.setReady(!me.ready)}
              >
                {me.ready
                  ? snapshot.players[1]
                    ? 'Ready – waiting for your friend'
                    : 'Ready – starts when your friend joins'
                  : isHost
                    ? 'I’m ready – start the match'
                    : 'I’m ready'}
              </Button>
            )}
            {isHost && (
              <Button size="lg" variant="secondary" onClick={() => setPicker(true)}>
                Change game
              </Button>
            )}
            <Button size="lg" variant="danger" loading={leaving} icon={<LogOut className="size-5" />} onClick={leave}>
              {isHost ? 'Cancel room' : 'Leave'}
            </Button>
          </div>
        </div>
        {snapshot.players[1] && (
          <ChatCard className="mt-4" messages={snapshot.chat} me={snapshot.you} onSend={actions.sendChat} disabled={!connected} listClassName="h-48" />
        )}
        {snapshot.history.length > 0 && (
          <div className="mt-4">
            <MatchHistory history={snapshot.history} />
          </div>
        )}
      </div>
      {isHost && (
        <GamePickerModal open={picker} onClose={() => setPicker(false)} current={snapshot.gameType} onPick={(t, o) => actions.changeGame(t, o)} />
      )}
    </PageShell>
  );
}
