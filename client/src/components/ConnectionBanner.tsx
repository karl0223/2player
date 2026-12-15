import { WifiOff } from 'lucide-react';
import { useSocket } from '../contexts/SocketContext';

export function ConnectionBanner() {
  const { reconnecting } = useSocket();
  if (!reconnecting) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[70] flex justify-center p-2" role="status">
      <div className="flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-950/90 px-4 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur">
        <WifiOff className="size-3.5" />
        Connection lost – reconnecting… your match is safe.
      </div>
    </div>
  );
}
