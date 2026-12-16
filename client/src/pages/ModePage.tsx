import { ArrowLeft, ArrowRight, Bot, CircleHelp, Clock, Radio, Shuffle, Trophy, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { GAME_META, PLAYER_NAME_MAX, TUTORIALS } from '@shared/constants';
import { AI_DIFFICULTIES, GAME_TYPES, type AiDifficulty, type GameMode, type GameOptions, type GameType, type RoomSnapshot, type SessionInfo } from '@shared/types';
import { Button } from '../components/Button';
import { GameIcon } from '../components/GameIcon';
import { GameOptionsPicker } from '../components/GameOptionsPicker';
import { GameOnline } from '../components/OnlineCount';
import { useMatchmaking } from '../contexts/MatchmakingContext';
import { usePresence, useViewingGame } from '../contexts/PresenceContext';
import { TutorialModal } from '../components/TutorialModal';
import { useSocket } from '../contexts/SocketContext';
import { useSound } from '../contexts/SoundContext';
import { useToast } from '../contexts/ToastContext';
import { aiStatsFor, formatDuration } from '../services/aiStats';
import { getSavedName, saveName, saveSession } from '../services/session';
import { errorMessage, request } from '../services/socket';
import { cn } from '../utils/cn';
import NotFoundPage from './NotFoundPage';
import { PageShell } from './PageShell';

const DIFFICULTY_INFO: Record<AiDifficulty, { label: string; blurb: string; tone: string }> = {
  easy: { label: 'Easy', blurb: 'Relaxed – makes mistakes', tone: 'from-emerald-500 to-teal-600' },
  medium: { label: 'Medium', blurb: 'Solid, sensible play', tone: 'from-amber-500 to-orange-600' },
  hard: { label: 'Hard', blurb: 'Plays to win', tone: 'from-rose-500 to-fuchsia-600' },
};

/**
 * Mode selection for one game: "2 Players" (online invite link) or "Vs AI".
 * The difficulty picker only appears after choosing Vs AI.
 */
export default function ModePage() {
  const { gameType = '' } = useParams();
  if (!(GAME_TYPES as readonly string[]).includes(gameType)) return <NotFoundPage />;
  return <ModeScreen key={gameType} game={gameType as GameType} />;
}

function ModeScreen({ game }: { game: GameType }) {
  const meta = GAME_META[game];
  const { socket, connected } = useSocket();
  const { counts, ready: presenceReady } = usePresence();
  const matchmaking = useMatchmaking();
  const [finding, setFinding] = useState(false);
  useViewingGame(game);
  const searchingNow = counts?.searching[game] ?? 0;
  const navigate = useNavigate();
  const toast = useToast();
  const { play } = useSound();
  const params = new URLSearchParams(window.location.search);
  const initialDifficulty = AI_DIFFICULTIES.find((d) => d === params.get('difficulty'));
  const [name, setName] = useState(getSavedName);
  const [nameError, setNameError] = useState(false);
  const [mode, setMode] = useState<GameMode | null>(initialDifficulty || params.get('mode') === 'ai' ? 'ai' : null);
  const [difficulty, setDifficulty] = useState<AiDifficulty>(initialDifficulty ?? 'medium');
  const [options, setOptions] = useState<GameOptions>({});
  const [creating, setCreating] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const difficultyRef = useRef<HTMLElement>(null);
  const userPicked = useRef(false);
  // Bring the difficulty picker into view when the player taps Vs AI (it appears below the fold on phones).
  useEffect(() => {
    if (mode === 'ai' && userPicked.current) difficultyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [mode]);
  const stats = useMemo(() => aiStatsFor(game), [game]);
  const aiOnlyLuck = TUTORIALS[game].vsAi?.includes('difficulty doesn’t change');

  const choose = (m: GameMode) => {
    play('click');
    userPicked.current = true;
    setMode(m);
  };

  const requireName = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(true);
      document.getElementById('player-name')?.focus();
      toast('Enter your name first.', 'error');
    }
    return trimmed;
  };

  /** Join the queue for this game – only real people searching for the same game are matched. */
  const findRandom = async () => {
    const trimmed = requireName();
    if (!trimmed) return;
    play('click');
    setFinding(true);
    await matchmaking.find(game, trimmed);
    setFinding(false);
  };

  const start = async () => {
    const trimmed = requireName();
    if (!trimmed) return;
    if (!mode) return;
    setCreating(true);
    try {
      const res = await request<{ session: SessionInfo; snapshot: RoomSnapshot }>(socket, 'create_room', {
        name: trimmed,
        gameType: game,
        options,
        mode,
        ...(mode === 'ai' ? { difficulty } : {}),
      });
      saveName(trimmed);
      saveSession(res.session);
      navigate(`/room/${res.session.roomCode}`);
    } catch (err) {
      toast(errorMessage(err), 'error');
      setCreating(false);
    }
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-xl pb-10 pt-4 sm:pt-8">
        <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg py-1 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="size-4" /> All games
        </Link>

        {/* Game hero */}
        <div className="card relative mt-3 overflow-hidden p-5 sm:p-6">
          <div className={cn('pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-gradient-to-br opacity-25 blur-3xl', meta.accent)} />
          <div className="flex items-center gap-4">
            <GameIcon type={game} className="size-14 rounded-2xl sm:size-16" />
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">{meta.name}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="size-3.5" /> {meta.duration}
                {meta.realtime && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 text-[10px] font-semibold text-rose-300">
                    <Radio className="size-2.5" /> LIVE
                  </span>
                )}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{meta.description}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <GameOnline game={game} long className="text-sm" />
            {searchingNow > 0 && (
              <span className="inline-flex items-center gap-1 text-sm font-medium text-violet-200">
                <Shuffle className="size-3.5" /> {searchingNow} searching for a match
              </span>
            )}
          </p>
          <button onClick={() => setTutorial(true)} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-sm font-semibold text-violet-200 hover:bg-white/10 hover:text-white">
            <CircleHelp className="size-4" /> How to play
          </button>
        </div>

        {/* Name */}
        <div className="card mt-4 p-4 sm:p-5">
          <label htmlFor="player-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your name
          </label>
          <input
            id="player-name"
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
        </div>

        {/* Random matchmaking */}
        <button
          type="button"
          onClick={findRandom}
          disabled={!connected || !presenceReady || finding}
          className="group relative mt-5 flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 p-4 text-left text-white shadow-xl shadow-emerald-950/40 transition active:scale-[0.98] disabled:opacity-60 sm:p-5"
        >
          <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(255,255,255,0.25),transparent_55%)]" />
          <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-white/20 sm:size-14">
            <Shuffle className="size-6 transition group-hover:rotate-12 sm:size-7" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block font-display text-lg font-bold uppercase leading-tight tracking-wide sm:text-xl">{finding ? 'Joining queue…' : 'Find a random player'}</span>
            <span className="mt-0.5 block text-xs text-white/85 sm:text-sm">
              {searchingNow > 0 ? `${searchingNow} ${searchingNow === 1 ? 'player is' : 'players are'} searching – jump in!` : `Get matched with a real person playing ${meta.name}`}
            </span>
          </span>
          <ArrowRight className="relative size-5 shrink-0" />
        </button>

        {/* Mode */}
        <h2 className="mb-2 mt-6 font-display text-lg font-bold">Or choose a mode</h2>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Game mode">
          {(
            [
              { id: 'pvp', icon: Users, title: '2 Players', blurb: 'Invite a friend with a link' },
              { id: 'ai', icon: Bot, title: 'Vs AI', blurb: 'Play the computer now' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => choose(m.id)}
              className={cn(
                'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition active:scale-[0.98]',
                mode === m.id ? 'border-violet-400/80 bg-violet-500/[0.14] shadow-lg shadow-violet-900/30' : 'border-white/[0.07] bg-ink-850/70 hover:border-white/15',
              )}
            >
              <span className={cn('grid size-10 place-items-center rounded-xl', mode === m.id ? 'bg-gradient-to-br from-violet-500 to-indigo-500 text-white' : 'bg-white/[0.06] text-slate-300')}>
                <m.icon className="size-5" />
              </span>
              <span className="font-display text-base font-bold leading-tight">{m.title}</span>
              <span className="text-xs text-slate-400">{m.blurb}</span>
            </button>
          ))}
        </div>

        {/* Difficulty – only after choosing Vs AI */}
        {mode === 'ai' && (
          <section ref={difficultyRef} className="mt-5 scroll-mb-28 animate-fade-up" aria-labelledby="difficulty-heading">
            <h2 id="difficulty-heading" className="mb-2 font-display text-lg font-bold">
              Difficulty
            </h2>
            {aiOnlyLuck && <p className="-mt-1 mb-2 text-xs text-slate-500">This game is pure luck – difficulty doesn’t change the AI.</p>}
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="AI difficulty">
              {AI_DIFFICULTIES.map((d) => {
                const info = DIFFICULTY_INFO[d];
                const rec = stats[d];
                return (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={difficulty === d}
                    onClick={() => {
                      play('click');
                      setDifficulty(d);
                    }}
                    className={cn(
                      'rounded-2xl border p-3 text-left transition active:scale-[0.98]',
                      difficulty === d ? 'border-white/30 bg-white/[0.08]' : 'border-white/[0.07] bg-ink-850/70 hover:border-white/15',
                    )}
                  >
                    <span className={cn('inline-block rounded-lg bg-gradient-to-r px-2 py-0.5 text-sm font-bold text-white', info.tone)}>{info.label}</span>
                    <span className="mt-1.5 block text-[11px] leading-snug text-slate-400">{info.blurb}</span>
                    <span className="mt-2 block text-[11px] tabular-nums text-slate-500" aria-label={`${rec?.wins ?? 0} wins, ${rec?.losses ?? 0} losses, ${rec?.draws ?? 0} draws`}>
                      {rec ? `W${rec.wins} · L${rec.losses} · D${rec.draws}` : 'Not played yet'}
                    </span>
                  </button>
                );
              })}
            </div>
            {stats[difficulty]?.bestWinMs && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-200/80">
                <Trophy className="size-3.5" /> Fastest win on {DIFFICULTY_INFO[difficulty].label}: {formatDuration(stats[difficulty]!.bestWinMs)}
              </p>
            )}
          </section>
        )}

        {mode && meta.hasOptions && (
          <div className="card mt-5 animate-fade-up p-4">
            <GameOptionsPicker gameType={game} options={options} onChange={setOptions} />
          </div>
        )}

        <div className="sticky bottom-0 -mx-4 mt-6 bg-gradient-to-t from-ink-900 via-ink-900/95 to-transparent px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 sm:static sm:mx-0 sm:bg-none sm:p-0">
          <Button size="lg" className="w-full" disabled={!mode || !connected} loading={creating} onClick={start} icon={<ArrowRight className="size-5" />}>
            {!connected ? 'Connecting…' : mode === 'ai' ? `Start vs AI (${DIFFICULTY_INFO[difficulty].label})` : mode === 'pvp' ? 'Create Game Room' : 'Choose a mode'}
          </Button>
          {mode === 'pvp' && <p className="mt-2 text-center text-xs text-slate-500">You’ll get an invitation link to send to your friend.</p>}
        </div>
      </div>
      <TutorialModal game={game} open={tutorial} onClose={() => setTutorial(false)} />
    </PageShell>
  );
}
