import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameType, PresenceCounts } from '@shared/types';
import { getClientId } from '../services/clientId';
import { useSocket } from './SocketContext';

/** How often an active tab tells the server it's still here (server forgets it after 75 s of silence). */
const HEARTBEAT_MS = 20_000;

interface PresenceState {
  /** Live counts from the server, or null until the first update arrives (never guessed). */
  counts: PresenceCounts | null;
  /** Report which game this tab is on. `keepAlive` keeps counting while the tab is hidden (queue / in a room). */
  setViewing: (game: GameType | null, keepAlive?: boolean) => void;
  /** Resolves once the server knows this browser's id (needed before matchmaking). */
  ready: boolean;
}

const PresenceContext = createContext<PresenceState | null>(null);

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { socket, connected } = useSocket();
  const [counts, setCounts] = useState<PresenceCounts | null>(null);
  const [ready, setReady] = useState(false);
  const viewing = useRef<{ game: GameType | null; keepAlive: boolean }>({ game: null, keepAlive: false });

  const beat = useCallback(() => {
    if (!socket.connected) return;
    // Hidden tabs that are just browsing stop counting; ones searching or seated in a room keep counting.
    if (document.visibilityState !== 'visible' && !viewing.current.keepAlive) return;
    socket.emit('presence_heartbeat', { game: viewing.current.game });
  }, [socket]);

  useEffect(() => {
    const onCounts = (c: PresenceCounts) => setCounts(c);
    socket.on('presence_counts', onCounts);
    return () => {
      socket.off('presence_counts', onCounts);
    };
  }, [socket]);

  // Identify on every (re)connection, then report the current game straight away.
  useEffect(() => {
    if (!connected) {
      setReady(false);
      return;
    }
    let live = true;
    socket.emit('presence_hello', { clientId: getClientId() }, (res) => {
      if (!live) return;
      if (res.ok) {
        setCounts(res.data);
        setReady(true);
        beat();
      }
    });
    return () => {
      live = false;
    };
  }, [connected, socket, beat]);

  useEffect(() => {
    const timer = setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => document.visibilityState === 'visible' && beat();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [beat]);

  const setViewing = useCallback(
    (game: GameType | null, keepAlive = false) => {
      const v = viewing.current;
      if (v.game === game && v.keepAlive === keepAlive) return;
      viewing.current = { game, keepAlive };
      beat();
    },
    [beat],
  );

  return <PresenceContext.Provider value={{ counts, setViewing, ready }}>{children}</PresenceContext.Provider>;
}

export function usePresence() {
  const ctx = useContext(PresenceContext);
  if (!ctx) throw new Error('usePresence must be used inside <PresenceProvider>');
  return ctx;
}

/** Count this tab as viewing/playing `game` while the component is mounted. */
export function useViewingGame(game: GameType | null | undefined, keepAlive = false) {
  const { setViewing } = usePresence();
  useEffect(() => {
    setViewing(game ?? null, keepAlive);
  }, [game, keepAlive, setViewing]);
  useEffect(() => () => setViewing(null), [setViewing]);
}
