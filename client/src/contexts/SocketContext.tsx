import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createSocket, type AppSocket } from '../services/socket';

interface SocketState {
  socket: AppSocket;
  connected: boolean;
  /** True after the first successful connection was lost (used for the "reconnecting" banner). */
  reconnecting: boolean;
}

const SocketContext = createContext<SocketState | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const socket = useMemo(() => createSocket(), []);
  const [connected, setConnected] = useState(socket.connected);
  const [hasConnected, setHasConnected] = useState(false);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setHasConnected(true);
    };
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) onConnect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [socket]);

  // The provider lives for the whole page, so connect once and never tear down on unmount.
  // (Disconnecting in a cleanup makes React StrictMode's dev-only mount → unmount → mount
  // cycle abort the first WebSocket handshake, which Vite logs as "ws proxy error: EPIPE".)
  useEffect(() => {
    if (!socket.active) socket.connect();
  }, [socket]);

  return (
    <SocketContext.Provider value={{ socket, connected, reconnecting: hasConnected && !connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside <SocketProvider>');
  return ctx;
}
