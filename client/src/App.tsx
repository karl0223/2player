import { Route, Routes } from 'react-router';
import { ConnectionBanner } from './components/ConnectionBanner';
import { SocketProvider } from './contexts/SocketContext';
import { SoundProvider } from './contexts/SoundContext';
import { ToastProvider } from './contexts/ToastContext';
import HomePage from './pages/HomePage';
import ModePage from './pages/ModePage';
import NotFoundPage from './pages/NotFoundPage';
import RoomPage from './pages/RoomPage';

export default function App() {
  return (
    <SocketProvider>
      <SoundProvider>
        <ToastProvider>
          <ConnectionBanner />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/play/:gameType" element={<ModePage />} />
            <Route path="/room/:code" element={<RoomPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ToastProvider>
      </SoundProvider>
    </SocketProvider>
  );
}
