import { ArrowRight, Clock, DoorOpen, Gamepad2, Link2, Play, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { GAMES, GAME_META, PLAYER_NAME_MAX } from '@shared/constants';
import type { GameOptions, GameType, RoomSnapshot, SessionInfo } from '@shared/types';
import { Button } from '../components/Button';
import { GameIcon } from '../components/GameIcon';
import { GameOptionsPicker } from '../components/GameOptionsPicker';
import { useSocket } from '../contexts/SocketContext';
import { useSound } from '../contexts/SoundContext';
import { useToast } from '../contexts/ToastContext';
import { getSavedName, saveName, saveSession } from '../services/session';
import { errorMessage, request } from '../services/socket';
import { cn } from '../utils/cn';
import { parseRoomInput } from '../utils/room';
import { PageShell } from './PageShell';

/**
 * Mobile-first home page.
 *  • Phones: name → game tiles → join box, with a sticky bottom bar holding the selected game,
 *    its options and the "Create Game Room" button.
 *  • Desktop (lg+): game grid on the left, a sticky side panel with name / create / join.
 */
export default function HomePage() {
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const toast = useToast();
  const { play } = useSound();
  const [name, setName] = useState(getSavedName);
  const [selected, setSelected] = useState<GameType | null>(null);
  const [options, setOptions] = useState<GameOptions>({});
  const [creating, setCreating] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [nameError, setNameError] = useState(false);
  const nameRefs = useRef<(HTMLInputElement | null)[]>([]);

  const pick = (type: GameType) => {
    play('click');
    setSelected(type);
    setOptions({});
  };

  const focusName = () => {
    // Focus whichever name field is currently visible (mobile or desktop layout).
    const input = nameRefs.current.find((el) => el && el.offsetParent !== null);
    input?.focus();
    input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const createRoom = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(true);
      focusName();
      toast('Enter your name first.', 'error');
      return;
    }
    if (!selected) return;
    setCreating(true);
    try {
      const res = await request<{ session: SessionInfo; snapshot: RoomSnapshot }>(socket, 'create_room', {
        name: trimmed,
        gameType: selected,
        options,
      });
      saveName(trimmed);
      saveSession(res.session);
      navigate(`/room/${res.session.roomCode}`);
    } catch (err) {
      toast(errorMessage(err), 'error');
      setCreating(false);
    }
  };

  const joinRoom = (e: FormEvent) => {
    e.preventDefault();
    const code = parseRoomInput(joinInput);
    if (!code) {
      toast('That doesn’t look like a room code. Codes have 6 characters, like X7K92P.', 'error');
      return;
    }
    if (name.trim()) saveName(name.trim());
    navigate(`/room/${code}`);
  };

  const nameField = (slot: number, idSuffix = '') => (
    <div>
      <label htmlFor={`player-name${idSuffix}`} className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
        Enter your name
      </label>
      <input
        id={`player-name${idSuffix}`}
        ref={(el) => {
          nameRefs.current[slot] = el;
        }}
        className={cn('input mt-2', nameError && 'border-rose-400/70 ring-4 ring-rose-500/20')}
        placeholder="e.g. Alex"
        maxLength={PLAYER_NAME_MAX}
        value={name}
        autoComplete="nickname"
        enterKeyHint="done"
        onChange={(e) => {
          setName(e.target.value);
          setNameError(false);
        }}
      />
      <p className="mt-1.5 text-xs text-slate-500">You’ll be Player 1 – the room creator.</p>
    </div>
  );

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

  const meta = selected ? GAME_META[selected] : null;

  return (
    <PageShell>
      {/* Hero */}
      <section className="pb-6 pt-6 text-center sm:pb-10 sm:pt-14">
        <div className="chip mx-auto mb-4 animate-fade-up sm:mb-6">
          <Sparkles className="size-3.5 text-fuchsia-300" /> 10 classic games · no sign-up
        </div>
        <h1 className="mx-auto max-w-3xl animate-fade-up font-display text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-7xl">
          Play Together, <span className="text-gradient">Anywhere.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl animate-fade-up text-base text-slate-400 sm:mt-5 sm:text-lg">
          Classic games. Real-time matches. One invitation link.
        </p>
        <div className="mt-5 hidden flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-400 sm:flex">
          <span className="flex items-center gap-1.5"><Zap className="size-4 text-amber-300" /> Instant real-time sync</span>
          <span className="flex items-center gap-1.5"><Link2 className="size-4 text-sky-300" /> Share one link</span>
          <span className="flex items-center gap-1.5"><ShieldCheck className="size-4 text-emerald-300" /> Cheat-proof server rules</span>
        </div>
      </section>

      {/* Phone: name first */}
      <div className="card mb-5 p-4 lg:hidden">{nameField(0)}</div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Game grid */}
        <section aria-labelledby="games-heading">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="games-heading" className="font-display text-xl font-bold sm:text-2xl">
              Choose a game
            </h2>
            <span className="text-sm text-slate-500">{GAMES.length} games</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-3">
            {GAMES.map((g, i) => {
              const active = selected === g.type;
              return (
                <button
                  key={g.type}
                  type="button"
                  onClick={() => pick(g.type)}
                  aria-pressed={active}
                  aria-label={`Play ${g.name}`}
                  style={{ animationDelay: `${i * 30}ms` }}
                  className={cn(
                    'group relative flex animate-fade-up flex-col overflow-hidden rounded-2xl border p-3 text-left transition duration-200 sm:rounded-3xl sm:p-5',
                    active
                      ? 'border-violet-400/80 bg-violet-500/[0.14] shadow-lg shadow-violet-900/30'
                      : 'border-white/[0.07] bg-ink-850/70 hover:border-white/15 hover:bg-ink-800/80 active:scale-[0.98]',
                  )}
                >
                  <div className={cn('pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-gradient-to-br opacity-20 blur-2xl', g.accent)} />
                  <div className="flex items-center gap-2.5 sm:items-start sm:gap-4">
                    <GameIcon type={g.type} className="size-10 rounded-xl sm:size-12 sm:rounded-2xl" />
                    <div className="min-w-0">
                      <h3 className="font-display text-[0.95rem] font-bold leading-tight sm:text-lg">{g.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 sm:text-xs">
                        <Clock className="size-3" /> {g.duration}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 hidden flex-1 text-sm leading-relaxed text-slate-400 sm:block">{g.description}</p>
                  <span
                    className={cn(
                      'mt-3 hidden h-9 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold sm:flex',
                      active ? 'bg-gradient-to-r from-violet-500 to-indigo-500 text-white' : 'border border-white/10 bg-white/[0.06] text-slate-200',
                    )}
                  >
                    <Play className="size-4" /> {active ? 'Selected' : 'Play'}
                  </span>
                  {active && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-violet-300 shadow-[0_0_10px] shadow-violet-300 sm:hidden" />}
                </button>
              );
            })}
          </div>

          {/* Phone: join */}
          <div className="card mt-5 p-4 lg:hidden">{joinForm('-m')}</div>
        </section>

        {/* Desktop side panel */}
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <div className="card p-6">
            <h2 className="mb-5 flex items-center gap-2 font-display text-xl font-bold">
              <Gamepad2 className="size-5 text-violet-300" /> Create your match
            </h2>
            {nameField(1, '-lg')}
            <div className="mt-5 rounded-2xl border border-white/[0.06] bg-ink-950/40 p-4">
              {meta ? (
                <div className="flex items-center gap-3">
                  <GameIcon type={meta.type} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Selected game</p>
                    <p className="truncate font-semibold">{meta.name}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-400">Pick a game from the list to get started.</p>
              )}
              {meta?.hasOptions && (
                <div className="mt-4">
                  <GameOptionsPicker gameType={meta.type} options={options} onChange={setOptions} />
                </div>
              )}
            </div>
            <Button size="lg" className="mt-5 w-full" disabled={!selected || !connected} loading={creating} onClick={createRoom} icon={<ArrowRight className="size-5" />}>
              Create Game Room
            </Button>
            {!connected && <p className="mt-2 text-center text-xs text-amber-300/80">Connecting to the game server…</p>}
            <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-600">
              <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
            </div>
            {joinForm('-lg')}
          </div>
        </aside>
      </div>

      {/* Phone: sticky create bar */}
      <div className="h-40 lg:hidden" aria-hidden />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-900/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto max-w-xl">
          {meta ? (
            <div className="mb-2.5 flex items-center gap-3">
              <GameIcon type={meta.type} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display font-bold leading-tight">{meta.name}</p>
                <p className="truncate text-xs text-slate-400">{meta.description}</p>
              </div>
            </div>
          ) : (
            <p className="mb-2.5 text-center text-sm text-slate-400">Tap a game to choose it</p>
          )}
          {meta?.hasOptions && (
            <div className="mb-2.5">
              <GameOptionsPicker gameType={meta.type} options={options} onChange={setOptions} compact />
            </div>
          )}
          <Button size="lg" className="w-full" disabled={!selected || !connected} loading={creating} onClick={createRoom} icon={<ArrowRight className="size-5" />}>
            {connected ? 'Create Game Room' : 'Connecting…'}
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
