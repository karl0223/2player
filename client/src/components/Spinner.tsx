import { LoaderCircle } from 'lucide-react';

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <LoaderCircle className="size-8 animate-spin text-violet-400" />
        <p className="text-sm">{label}</p>
      </div>
    </div>
  );
}
