import type { ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { GlobalOnline } from '../components/OnlineCount';
import { SoundToggle } from '../components/SoundToggle';

export function PageShell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-6">
        <Logo />
        <div className="flex items-center gap-2">
          <GlobalOnline />
          {right}
          <SoundToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 sm:px-6 sm:pb-16">{children}</main>
      <footer className="pb-6 text-center text-xs text-slate-600">DuoPlay · Classic games, real-time, anywhere.</footer>
    </div>
  );
}
