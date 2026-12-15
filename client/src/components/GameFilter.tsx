import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, GAMES, type GameCategory, type GameMeta } from '@shared/constants';
import { cn } from '../utils/cn';

export type CategoryFilter = 'all' | GameCategory;

const normalize = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** Search across name, description, keywords and category. Every word must match. */
export function filterGames(query: string, category: CategoryFilter): GameMeta[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return GAMES.filter((g) => {
    if (category !== 'all' && g.category !== category) return false;
    if (!words.length) return true;
    const cat = CATEGORIES.find((c) => c.id === g.category)!;
    const hay = normalize(`${g.name} ${g.description} ${g.keywords ?? ''} ${cat.name} ${g.realtime ? 'real-time realtime action' : ''}`);
    return words.every((w) => hay.includes(w));
  });
}

export function useGameFilter() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const results = useMemo(() => filterGames(query, category), [query, category]);
  const grouped = category === 'all' && !query.trim();
  return { query, setQuery, category, setCategory, results, grouped };
}

export function GameFilterBar({ query, setQuery, category, setCategory, idPrefix = 'games' }: ReturnType<typeof useGameFilter> & { idPrefix?: string }) {
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, GAMES.filter((g) => g.category === c.id).length])), []);
  const chips: { id: CategoryFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: GAMES.length },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.short, count: counts[c.id] })),
  ];
  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-slate-500" />
        <label htmlFor={`${idPrefix}-search`} className="sr-only">
          Search games
        </label>
        <input
          id={`${idPrefix}-search`}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="Search 40 games – try “cards”, “dice”, “race”…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input h-12 pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
          autoComplete="off"
        />
        {query && (
          <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-white" aria-label="Clear search">
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Game categories">
        {chips.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={category === c.id}
            onClick={() => setCategory(c.id)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition',
              category === c.id ? 'border-violet-400/70 bg-violet-500/20 text-white' : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white',
            )}
          >
            {c.label}
            <span className={cn('rounded-full px-1.5 text-[11px]', category === c.id ? 'bg-white/20' : 'bg-white/10')}>{c.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
