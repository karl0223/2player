import { ChevronDown, History, Trophy } from 'lucide-react';
import { useState } from 'react';
import { GAME_META, PLAYER_COLORS } from '@shared/constants';
import type { MatchRecord } from '@shared/types';

const isWide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;

/** Collapsed by default on phones, open on desktop. */
export function MatchHistory({ history }: { history: MatchRecord[] }) {
  const [open, setOpen] = useState(isWide);
  return (
    <div className="glass p-3 sm:p-4">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 text-sm font-semibold text-slate-300" aria-expanded={open}>
        <History className="size-4" /> Match history
        {history.length > 0 && <span className="rounded-full bg-white/10 px-2 text-xs text-slate-400">{history.length}</span>}
        <ChevronDown className={`ml-auto size-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        (history.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">Finished matches in this room will appear here.</p>
        ) : (
          <ol className="mt-3 max-h-72 space-y-2 overflow-y-auto">
            {[...history].reverse().map((m) => (
              <li key={`${m.matchNumber}-${m.finishedAt}`} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-3 py-2 text-xs">
                <span className="w-6 font-mono text-slate-500">#{m.matchNumber}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-200">{GAME_META[m.gameType].name}</p>
                  <p className="truncate text-slate-500">{m.summary}</p>
                </div>
                {m.draw || m.winner === null ? (
                  <span className="text-slate-400">Draw</span>
                ) : (
                  <span className="flex items-center gap-1 font-semibold" style={{ color: PLAYER_COLORS[m.winner] }}>
                    <Trophy className="size-3.5" />
                    <span className="max-w-20 truncate">{m.winnerName}</span>
                  </span>
                )}
              </li>
            ))}
          </ol>
        ))}
    </div>
  );
}
