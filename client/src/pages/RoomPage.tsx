import { CircleAlert, DoorClosed, SearchX, Users } from 'lucide-react';
import { useParams } from 'react-router';
import { Button } from '../components/Button';
import { FullPageSpinner } from '../components/Spinner';
import { StatusScreen } from '../components/StatusScreen';
import { useViewingGame } from '../contexts/PresenceContext';
import { useRoom } from '../hooks/useRoom';
import { MatchFoundScreen } from './room/MatchFoundScreen';
import { GameScreen } from './room/GameScreen';
import { NameEntry } from './room/NameEntry';
import { WaitingRoom } from './room/WaitingRoom';
import { PageShell } from './PageShell';

export default function RoomPage() {
  const { code: rawCode = '' } = useParams();
  const code = rawCode.toUpperCase();
  const room = useRoom(code);
  const { phase, snapshot } = room;
  // Players in a room count as online for that game, even with the tab in the background.
  useViewingGame(phase === 'in-room' ? snapshot?.gameType : null, true);

  if (phase === 'in-room' && snapshot) {
    if (snapshot.matchmade && snapshot.status === 'waiting' && snapshot.readyInMs !== null) return <MatchFoundScreen snapshot={snapshot} actions={room.actions} />;
    if (snapshot.status === 'waiting' || !snapshot.game) return <WaitingRoom snapshot={snapshot} actions={room.actions} />;
    return <GameScreen snapshot={snapshot} actions={room.actions} />;
  }

  return (
    <PageShell>
      {phase === 'loading' && <FullPageSpinner label="Finding your room…" />}
      {phase === 'joining' && <FullPageSpinner label="Joining room…" />}
      {phase === 'in-room' && !snapshot && <FullPageSpinner label="Syncing…" />}
      {phase === 'name-entry' && room.info && <NameEntry info={room.info} onJoin={room.join} />}
      {phase === 'not-found' && (
        <StatusScreen icon={<SearchX className="size-8" />} title="Room not found">
          The room <span className="font-mono font-semibold text-slate-200">{code}</span> doesn’t exist or has expired. Ask your friend for a new invitation link.
        </StatusScreen>
      )}
      {phase === 'full' && (
        <StatusScreen icon={<Users className="size-8" />} title="This room is full">
          Room <span className="font-mono font-semibold text-slate-200">{code}</span> already has two players. Rooms are private to the two people playing.
        </StatusScreen>
      )}
      {phase === 'closed' && (
        <StatusScreen icon={<DoorClosed className="size-8" />} title="Room closed">
          {room.closedReason ?? 'This room has been closed.'}
        </StatusScreen>
      )}
      {phase === 'error' && (
        <StatusScreen
          icon={<CircleAlert className="size-8" />}
          title="Something went wrong"
          action={
            <Button className="w-full" onClick={() => window.location.reload()}>
              Try again
            </Button>
          }
        >
          {room.errorText ?? 'We couldn’t load this room.'}
        </StatusScreen>
      )}
    </PageShell>
  );
}
