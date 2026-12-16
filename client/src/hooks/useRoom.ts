import { useCallback, useEffect, useRef, useState } from 'react';
import { ROOM_CODE_PATTERN } from '@shared/constants';
import type { AiDifficulty, ChatMessage, GameOptions, GameType, PlayerIndex, RoomInfo, RoomSnapshot, SessionInfo } from '@shared/types';
import { useSocket } from '../contexts/SocketContext';
import { useSound } from '../contexts/SoundContext';
import { useToast } from '../contexts/ToastContext';
import { fetchRoomInfo } from '../services/api';
import { clearSession, getSession, saveName, saveSession } from '../services/session';
import { errorMessage, request, SocketRequestError } from '../services/socket';
import { liveGame } from '../games/live';

export type RoomPhase = 'loading' | 'not-found' | 'full' | 'closed' | 'name-entry' | 'joining' | 'in-room' | 'error';

interface JoinResult {
  session: SessionInfo;
  snapshot: RoomSnapshot;
}

/**
 * All client-side room logic: joining with a name or a saved session token,
 * staying in sync with server snapshots, auto-rejoining after reconnects, and actions.
 */
export function useRoom(code: string) {
  const { socket, connected } = useSocket();
  const toast = useToast();
  const { play } = useSound();
  const [phase, setPhase] = useState<RoomPhase>('loading');
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const snapRef = useRef<RoomSnapshot | null>(null);
  const phaseRef = useRef<RoomPhase>('loading');
  phaseRef.current = phase;

  const applySnapshot = useCallback(
    (snap: RoomSnapshot) => {
      if (snap.code !== code) return;
      const current = snapRef.current;
      // Ignore out-of-order snapshots.
      if (current && snap.matchNumber === current.matchNumber && snap.version < current.version) return;
      snapRef.current = snap;
      setSnapshot(snap);
      liveGame.set(snap.game);
    },
    [code],
  );

  /** Fetch public info and decide between "name entry", "room full" and "not found". */
  const loadInfo = useCallback(async () => {
    const res = await fetchRoomInfo(code);
    if (res.status === 'not-found') return setPhase('not-found');
    if (res.status === 'error') {
      setErrorText(res.message);
      return setPhase('error');
    }
    setInfo(res.info);
    setPhase(res.info.full ? 'full' : 'name-entry');
  }, [code]);

  const handleJoined = useCallback(
    (res: JoinResult) => {
      saveSession(res.session);
      snapRef.current = null;
      applySnapshot(res.snapshot);
      setPhase('in-room');
    },
    [applySnapshot],
  );

  /** Reclaim our seat with the saved token. */
  const resume = useCallback(async () => {
    const session = getSession(code);
    if (!session) return false;
    try {
      const res = await request<JoinResult>(socket, 'join_room', { roomCode: code, token: session.token });
      handleJoined(res);
      return true;
    } catch (err) {
      if (err instanceof SocketRequestError) {
        if (err.error.code === 'ROOM_NOT_FOUND') {
          clearSession(code);
          setPhase('not-found');
          return true;
        }
        // Token no longer valid for this room (seat was freed or replaced).
        if (err.error.code === 'ROOM_FULL' || err.error.code === 'INVALID_INPUT') {
          clearSession(code);
          return false;
        }
      }
      setErrorText(errorMessage(err));
      setPhase('error');
      return true;
    }
  }, [code, socket, handleJoined]);

  // Initial load.
  useEffect(() => {
    if (!ROOM_CODE_PATTERN.test(code)) {
      setPhase('not-found');
      return;
    }
    if (!connected) return; // wait for the socket
    if (phaseRef.current !== 'loading') return;
    let cancelled = false;
    (async () => {
      const resumed = await resume();
      if (!cancelled && !resumed) await loadInfo();
    })();
    return () => {
      cancelled = true;
    };
  }, [code, connected, resume, loadInfo]);

  // Re-join automatically after a dropped connection.
  useEffect(() => {
    const onReconnect = () => {
      if (phaseRef.current === 'in-room') void resume();
    };
    socket.on('connect', onReconnect);
    return () => {
      socket.off('connect', onReconnect);
    };
  }, [socket, resume]);

  // Server → client events.
  useEffect(() => {
    const onSnap = (snap: RoomSnapshot) => applySnapshot(snap);
    const onGameUpdated = (snap: RoomSnapshot) => {
      const prevTurn = (snapRef.current?.game as { turn?: PlayerIndex | null } | null)?.turn;
      applySnapshot(snap);
      if (prevTurn !== undefined && prevTurn !== null && prevTurn !== snap.you && snap.status === 'playing') play('opponent');
    };
    const onStarted = (snap: RoomSnapshot) => {
      applySnapshot(snap);
      play('join');
    };
    const onPlayerConnected = ({ snapshot: snap, player, name }: { player: PlayerIndex; name: string; snapshot: RoomSnapshot }) => {
      applySnapshot(snap);
      if (snap.you !== player) {
        toast(`${name} is online`, 'success');
        play('join');
      }
    };
    const onPlayerDisconnected = ({ snapshot: snap, player, name }: { player: PlayerIndex; name: string; snapshot: RoomSnapshot }) => {
      applySnapshot(snap);
      if (snap.you !== player) {
        toast(`${name} disconnected – their seat is saved while they reconnect.`, 'info');
        play('leave');
      }
    };
    const onPlayerLeft = ({ snapshot: snap, name }: { player: PlayerIndex; name: string; snapshot: RoomSnapshot }) => {
      applySnapshot(snap);
      toast(`${name} left the room.`, 'info');
      play('leave');
    };
    const onFinished = ({ snapshot: snap, winner, draw }: { winner: PlayerIndex | null; draw: boolean; snapshot: RoomSnapshot }) => {
      applySnapshot(snap);
      play(draw ? 'draw' : winner === snap.you ? 'win' : 'lose');
    };
    const onClosed = ({ reason }: { reason: string }) => {
      clearSession(code);
      setClosedReason(reason);
      setPhase('closed');
    };
    const onError = (e: { message: string }) => toast(e.message, 'error');
    // Real-time frames: arcade boards read them straight from the live store at 60 fps;
    // React state is only refreshed a few times a second (scores, timers, banners).
    let lastCommit = 0;
    const onTick = (t: { code: string; matchNumber: number; game: unknown }) => {
      const current = snapRef.current;
      if (t.code !== code || !current || t.matchNumber !== current.matchNumber || current.status !== 'playing') return;
      liveGame.set(t.game);
      const prev = current.game as { scores?: number[]; banner?: string | null } | null;
      const next = t.game as { scores?: number[]; banner?: string | null };
      const important = JSON.stringify(prev?.scores) !== JSON.stringify(next.scores) || prev?.banner !== next.banner;
      const now = performance.now();
      if (important || now - lastCommit > 400) {
        lastCommit = now;
        const snap = { ...current, game: t.game };
        snapRef.current = snap;
        setSnapshot(snap);
      }
    };
    const onChat = (message: ChatMessage) => {
      const current = snapRef.current;
      if (!current || current.chat.some((m) => m.id === message.id)) return;
      const next = { ...current, chat: [...current.chat, message].slice(-50) };
      snapRef.current = next;
      setSnapshot(next);
      if (message.player !== current.you) play('chat');
    };

    socket.on('room_joined', onSnap);
    socket.on('room_created', onSnap);
    socket.on('room_updated', onSnap);
    socket.on('game_updated', onGameUpdated);
    socket.on('game_started', onStarted);
    socket.on('game_restarted', onStarted);
    socket.on('player_connected', onPlayerConnected);
    socket.on('player_disconnected', onPlayerDisconnected);
    socket.on('player_left', onPlayerLeft);
    socket.on('game_finished', onFinished);
    socket.on('room_closed', onClosed);
    socket.on('room_error', onError);
    socket.on('chat_message', onChat);
    socket.on('game_tick', onTick);
    return () => {
      socket.off('game_tick', onTick);
      socket.off('chat_message', onChat);
      socket.off('room_joined', onSnap);
      socket.off('room_created', onSnap);
      socket.off('room_updated', onSnap);
      socket.off('game_updated', onGameUpdated);
      socket.off('game_started', onStarted);
      socket.off('game_restarted', onStarted);
      socket.off('player_connected', onPlayerConnected);
      socket.off('player_disconnected', onPlayerDisconnected);
      socket.off('player_left', onPlayerLeft);
      socket.off('game_finished', onFinished);
      socket.off('room_closed', onClosed);
      socket.off('room_error', onError);
    };
  }, [socket, code, applySnapshot, toast, play]);

  /* ------------------------------- actions ------------------------------- */

  const run = useCallback(
    async <T,>(event: Parameters<typeof request>[1], payload: unknown): Promise<T | null> => {
      try {
        return await request<T>(socket, event, payload);
      } catch (err) {
        toast(errorMessage(err), 'error');
        play('error');
        if (err instanceof SocketRequestError && err.error.code === 'UNAUTHORIZED') void resume();
        return null;
      }
    },
    [socket, toast, play, resume],
  );

  const join = useCallback(
    async (name: string) => {
      setPhase('joining');
      saveName(name);
      try {
        handleJoined(await request<JoinResult>(socket, 'join_room', { roomCode: code, name }));
      } catch (err) {
        if (err instanceof SocketRequestError && err.error.code === 'ROOM_FULL') return setPhase('full');
        if (err instanceof SocketRequestError && err.error.code === 'ROOM_NOT_FOUND') return setPhase('not-found');
        toast(errorMessage(err), 'error');
        setPhase('name-entry');
      }
    },
    [socket, code, handleJoined, toast],
  );

  const actions = {
    setReady: (ready: boolean) => run('player_ready', { roomCode: code, ready }),
    move: (move: unknown) => {
      play('move');
      return run('make_move', { roomCode: code, move, version: snapRef.current?.version });
    },
    restart: () => run('restart_game', { roomCode: code }),
    changeGame: (gameType: GameType, options: GameOptions) => run('change_game', { roomCode: code, gameType, options }),
    /** Single-player rooms: switch AI difficulty (restarts the match). */
    setDifficulty: (difficulty: AiDifficulty) => run('set_ai_difficulty', { roomCode: code, difficulty }),
    /** Continuous controls for real-time games (fire-and-forget, may be dropped). */
    input: (input: unknown) => {
      socket.volatile.emit('game_input', { roomCode: code, input });
    },
    sendChat: (text: string) => run<ChatMessage>('send_chat', { roomCode: code, text }),
    rename: (name: string) => {
      saveName(name);
      return run('rename', { roomCode: code, name });
    },
    leave: async () => {
      await run('leave_room', { roomCode: code });
      clearSession(code);
    },
    /** Random matchmaking: turn down a match before it starts. */
    decline: async () => {
      await run('decline_match', { roomCode: code });
      clearSession(code);
    },
  };

  return { phase, info, snapshot, closedReason, errorText, join, actions };
}
