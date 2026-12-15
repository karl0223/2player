import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from './Button';

export function StatusScreen({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto grid min-h-[65vh] max-w-md place-items-center px-4">
      <div className="card w-full animate-fade-up p-8 text-center">
        <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-white/5 text-violet-300">{icon}</div>
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <div className="mt-2 text-sm leading-relaxed text-slate-400">{children}</div>
        <div className="mt-6 flex flex-col gap-2">
          {action}
          <Link to="/">
            <Button variant="secondary" className="w-full">
              Back to home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
