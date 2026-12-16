import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { GAME_META } from '@shared/constants';
import type { GameType, MatchFoundPayload } from '@shared/types';
import { getSavedName, saveName, saveSession } from '../services/session';
import { errorMessage, request } from '../services/socket';
import { usePresence } from './PresenceContext';
import { useSocket } from './SocketContext';
import { useSound } from './SoundContext';
import { useToast } from './ToastContext';

export type MatchmakingState =
  | { phase: 'idle' }
  | { phase: 'searching'; gameType: GameType; name: string; since: number; timeoutAt: number; notice?: string };

interface MatchmakingApi {
  state: MatchmakingState;
  find: (gameType: GameType, name: string) => Promise<boolean>;
  cancel: () => void;
}

const MatchmakingContext = createContext<MatchmakingApi | null>(null);

/**
 * Random matchmaking, kept above the routes so a search survives navigation
 * and the "searching" screen can follow the player around.
 */
export function MatchmakingProvider({ children }: { children: ReactNode }) {
  const { socket, connected } = useSocket();
  const { ready, setViewing } = usePresence();
  const navigate = useNavigate();
  const toast = useToast();
  const { play } = useSound();
  const [state, setState] = useState<MatchmakingState>({ phase: 'idle' });
  const stateRef = useRef(state);
  stateRef.current = state;
  /** Bumped whenever the server resolves a search (match found / cancelled / timed out / user cancel). */
  const epoch = useRef(0);

  const find = useCallback(
    async (gameType: GameType, name: string, notice?: string) => {
      const started = epoch.current;
      try {
        const res = await request<{ since: string; timeoutAt: string }>(socket, 'find_match', { gameType, name });
        saveName(name);
        // If an opponent was already waiting, "match found" arrives before this reply – don't reopen the search.
        if (epoch.current !== started) return true;
        setState({ phase: 'searching', gameType, name, since: new Date(res.since).getTime(), timeoutAt: new Date(res.timeoutAt).getTime(), notice });
        return true;
      } catch (err) {
        toast(errorMessage(err), 'error');
        if (epoch.current === started) setState({ phase: 'idle' });
        return false;
      }
    },
    [socket, toast],
  );

  const cancel = useCallback(() => {
    if (stateRef.current.phase !== 'searching') return;
    epoch.current++;
    setState({ phase: 'idle' });
    socket.emit('cancel_match', {});
  }, [socket]);

  // Keep the queue tab counted for its game even if the player switches apps while waiting.
  useEffect(() => {
    if (state.phase === 'searching') setViewing(state.gameType, true);
  }, [state, setViewing]);

  useEffect(() => {
    const onFound = (m: MatchFoundPayload) => {
      epoch.current++;
      setState({ phase: 'idle' });
      saveSession(m.session);
      play('join');
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      navigate(`/room/${m.session.roomCode}`);
    };
    const onTimeout = ({ gameType }: { gameType: GameType }) => {
      epoch.current++;
      setState({ phase: 'idle' });
      toast(`No one else is searching for ${GAME_META[gameType].name} right now. Try again, invite a friend, or play vs AI.`, 'info');
    };
    const onCancelled = ({ gameType, reason, requeued }: { gameType: GameType; reason: string; requeued: boolean }) => {
      epoch.current++;
      navigate(`/play/${gameType}`);
      if (requeued) {
        const name = stateRef.current.phase === 'searching' ? stateRef.current.name : getSavedName();
        setState({ phase: 'searching', gameType, name, since: Date.now(), timeoutAt: Date.now() + 5 * 60_000, notice: `${reason} Back in the queue…` });
      } else {
        setState({ phase: 'idle' });
        toast(reason, 'info');
      }
    };
    socket.on('match_found', onFound);
    socket.on('matchmaking_timeout', onTimeout);
    socket.on('match_cancelled', onCancelled);
    return () => {
      socket.off('match_found', onFound);
      socket.off('matchmaking_timeout', onTimeout);
      socket.off('match_cancelled', onCancelled);
    };
  }, [socket, navigate, toast, play]);

  // A dropped connection ends the search on the server; resume it automatically once we're back.
  const wasReady = useRef(false);
  useEffect(() => {
    const s = stateRef.current;
    if (ready && !wasReady.current && s.phase === 'searching' && s.name) void find(s.gameType, s.name, 'Reconnected – still searching…');
    wasReady.current = ready;
  }, [ready, find]);

  useEffect(() => {
    if (!connected && stateRef.current.phase === 'searching') setState((s) => (s.phase === 'searching' ? { ...s, notice: 'Connection lost – reconnecting…' } : s));
  }, [connected]);

  return <MatchmakingContext.Provider value={{ state, find: (g, n) => find(g, n), cancel }}>{children}</MatchmakingContext.Provider>;
}

export function useMatchmaking() {
  const ctx = useContext(MatchmakingContext);
  if (!ctx) throw new Error('useMatchmaking must be used inside <MatchmakingProvider>');
  return ctx;
}
