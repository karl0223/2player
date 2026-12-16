import { Bot, Clock, DoorOpen, Gamepad2, Link2, Play, Radio, SearchX, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { CATEGORIES, GAMES, gamesByCategory, type GameMeta } from '@shared/constants';
import { GameFilterBar, useGameFilter } from '../components/GameFilter';
import type { GameType } from '@shared/types';
import { Button } from '../components/Button';
import { GameIcon } from '../components/GameIcon';
import { useSound } from '../contexts/SoundContext';
import { useToast } from '../contexts/ToastContext';
import { cn } from '../utils/cn';
import { parseRoomInput } from '../utils/room';
import { GameOnline } from '../components/OnlineCount';
import { PageShell } from './PageShell';

/**
 * Mobile-first home page: searchable, categorised game grid plus a join-by-code box.
 * Choosing a game opens /play/:gameType, where the player picks 2 Players or Vs AI.
 */
export default function HomePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { play } = useSound();
  const [joinInput, setJoinInput] = useState('');

  /** Choosing a game opens its mode screen (2 Players / Vs AI). */
  const pick = (type: GameType) => {
    play('click');
    navigate(`/play/${type}`);
  };

  const joinRoom = (e: FormEvent) => {
    e.preventDefault();
    const code = parseRoomInput(joinInput);
    if (!code) {
      toast('That doesn’t look like a room code. Codes have 6 characters, like X7K92P.', 'error');
      return;
    }
    navigate(`/room/${code}`);
  };

  const joinForm = (idSuffix = '') => (
    <form onSubmit={joinRoom}>
      <label htmlFor={`join-code${idSuffix}`} className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
        Join a room
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id={`join-code${idSuffix}`}
          className="input min-w-0 font-mono uppercase tracking-widest"
          placeholder="X7K92P or link"
          value={joinInput}
          onChange={(e) => setJoinInput(e.target.value)}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
        <Button type="submit" variant="secondary" className="h-auto w-14 shrink-0" aria-label="Join room" icon={<DoorOpen className="size-5" />} />
      </div>
    </form>
  );

  const filter = useGameFilter();

  const renderTiles = (list: GameMeta[]) => (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-3">
      {list.map((g, i) => {
              return (
                <button
                  key={g.type}
                  type="button"
                  onClick={() => pick(g.type)}
                  aria-label={`Play ${g.name}`}
                  style={{ animationDelay: `${i * 30}ms` }}
                  className={cn(
                    'group relative flex animate-fade-up flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-850/70 p-3 text-left transition duration-200 hover:border-white/15 hover:bg-ink-800/80 active:scale-[0.98] sm:rounded-3xl sm:p-5',
                  )}
                >
                  <div className={cn('pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-gradient-to-br opacity-20 blur-2xl', g.accent)} />
                  <div className="flex items-center gap-2.5 sm:items-start sm:gap-4">
                    <GameIcon type={g.type} className="size-10 rounded-xl sm:size-12 sm:rounded-2xl" />
                    <div className="min-w-0">
                      <h3 className="font-display text-[0.95rem] font-bold leading-tight sm:text-lg">{g.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 sm:text-xs">
                        <Clock className="size-3" /> {g.duration}
                        {g.realtime && (
                          <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 text-[10px] font-semibold text-rose-300">
                            <Radio className="size-2.5" /> LIVE
                          </span>
                        )}
                      </p>
                      <GameOnline game={g.type} className="mt-1" />
                    </div>
                  </div>
                  <p className="mt-3 hidden flex-1 text-sm leading-relaxed text-slate-400 sm:block">{g.description}</p>
                  <span
                    className={cn(
                      'mt-3 hidden h-9 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] text-sm font-semibold text-slate-200 transition group-hover:bg-gradient-to-r group-hover:from-violet-500 group-hover:to-indigo-500 group-hover:text-white sm:flex',
                    )}
                  >
                    <Play className="size-4" /> Play
                  </span>
                </button>
              );
            })}
          </div>
  );


  return (
    <PageShell>
      {/* Hero */}
      <section className="pb-6 pt-6 text-center sm:pb-10 sm:pt-14">
        <div className="chip mx-auto mb-4 animate-fade-up sm:mb-6">
          <Sparkles className="size-3.5 text-fuchsia-300" /> 40 games · play a friend or the AI · no sign-up
        </div>
        <h1 className="mx-auto max-w-3xl animate-fade-up font-display text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-7xl">
          Play Together, <span className="text-gradient">Anywhere.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl animate-fade-up text-base text-slate-400 sm:mt-5 sm:text-lg">
          Classic games. Real-time matches. Invite a friend – or take on the AI.
        </p>
        <div className="mt-5 hidden flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-400 sm:flex">
          <span className="flex items-center gap-1.5"><Zap className="size-4 text-amber-300" /> Instant real-time sync</span>
          <span className="flex items-center gap-1.5"><Link2 className="size-4 text-sky-300" /> Share one link</span>
          <span className="flex items-center gap-1.5"><Bot className="size-4 text-emerald-300" /> Easy · Medium · Hard AI</span>
          <span className="flex items-center gap-1.5"><ShieldCheck className="size-4 text-emerald-300" /> Cheat-proof server rules</span>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Game grid */}
        <section aria-labelledby="games-heading" className="min-w-0">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="games-heading" className="font-display text-xl font-bold sm:text-2xl">
              Choose a game
            </h2>
            <span className="text-sm text-slate-500">{filter.grouped ? `${GAMES.length} games` : `${filter.results.length} found`}</span>
          </div>
          <div className="sticky top-0 z-20 -mx-4 mb-4 bg-ink-900/85 px-4 py-2 backdrop-blur-xl sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
            <GameFilterBar {...filter} />
          </div>
          {filter.grouped ? (
            <div className="space-y-7">
              {CATEGORIES.map((cat) => (
                <section key={cat.id} aria-labelledby={`cat-${cat.id}`}>
                  <div className="mb-2.5 flex items-baseline justify-between gap-3">
                    <h3 id={`cat-${cat.id}`} className="font-display text-lg font-bold">
                      {cat.name}
                    </h3>
                    <button onClick={() => filter.setCategory(cat.id)} className="shrink-0 text-xs text-violet-300 hover:text-white">
                      {gamesByCategory(cat.id).length} games
                    </button>
                  </div>
                  <p className="-mt-1.5 mb-3 text-xs text-slate-500">{cat.description}</p>
                  {renderTiles(gamesByCategory(cat.id))}
                </section>
              ))}
            </div>
          ) : filter.results.length ? (
            renderTiles(filter.results)
          ) : (
            <div className="glass py-12 text-center">
              <SearchX className="mx-auto size-8 text-slate-500" />
              <p className="mt-2 font-semibold">No games match “{filter.query}”</p>
              <button onClick={() => { filter.setQuery(''); filter.setCategory('all'); }} className="mt-2 text-sm text-violet-300 hover:text-white">
                Show all games
              </button>
            </div>
          )}

          {/* Phone: join */}
          <div className="card mt-5 p-4 lg:hidden">{joinForm('-m')}</div>
        </section>

        {/* Desktop side panel */}
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <div className="card p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
              <Gamepad2 className="size-5 text-violet-300" /> How it works
            </h2>
            <ol className="space-y-3 text-sm text-slate-300">
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-violet-500/30 text-xs font-bold">1</span> Pick any game from the list.</li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-violet-500/30 text-xs font-bold">2</span> Choose <b className="text-white">2 Players</b> to invite a friend, or <b className="text-white">Vs AI</b> to play right away.</li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-violet-500/30 text-xs font-bold">3</span> New to a game? Open its step-by-step tutorial.</li>
            </ol>
            <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-600">
              <span className="h-px flex-1 bg-white/10" /> got a code? <span className="h-px flex-1 bg-white/10" />
            </div>
            {joinForm('-lg')}
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
