import { Bot, CircleHelp, Clock, Eye, Gamepad2, Gauge, House, LogOut, RotateCcw, Trophy } from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { GAME_META, PLAYER_COLORS } from '@shared/constants';
import { AI_DIFFICULTIES, type AiDifficulty, type BaseGameState, type PlayerIndex, type RoomSnapshot } from '@shared/types';
import type {
  ArcadeState,
  BattleshipView,
  BlackjackView,
  CodebreakerView,
  Duel2048State,
  MastermindView,
  NumberBattleView,
  RpslsView,
  RpsView,
  SudokuView,
  TruthOrDareState,
  WarView,
} from '@shared/game-rules';
import { Button } from '../../components/Button';
import { ChatCard, ChatFab } from '../../components/ChatPanel';
import { GameIcon } from '../../components/GameIcon';
import { GamePickerModal } from '../../components/GamePickerModal';
import { MatchHistory } from '../../components/MatchHistory';
import { Modal } from '../../components/Modal';
import { TutorialModal } from '../../components/TutorialModal';
import { formatDuration, recordAiMatch } from '../../services/aiStats';
import { Avatar, PlayerBadge } from '../../components/PlayerBadge';
import { SoundToggle } from '../../components/SoundToggle';
import { Logo } from '../../components/Logo';
import { useSocket } from '../../contexts/SocketContext';
import { GAME_BOARDS } from '../../games';
import { cn } from '../../utils/cn';
import type { RoomActions } from './types';
import { PLAYER_NAME_MAX } from '@shared/constants';

/** Games whose in-match score is meaningful (otherwise the badges show wins in this room). */
const SCORING_GAMES = new Set([
  'dots-and-boxes', 'sos', 'battleship', 'rock-paper-scissors', 'reversi', 'checkers', 'chinese-checkers', 'nine-mens-morris', 'mancala',
  'dots-race', 'hangman', 'ultimate-tic-tac-toe', 'memory-match', 'make-24', 'word-search', 'sudoku-race', 'duel-2048', 'number-battle',
  'war', 'blackjack', 'truth-or-dare', 'rpsls', 'pong', 'air-hockey', 'snake-duel', 'tank-battle', 'battle-arena', 'brick-breaker', 'racing',
]);

function statusLine(snapshot: RoomSnapshot, names: [string, string]): { text: string; mine: boolean; thinking?: boolean } {
  const g = snapshot.game as BaseGameState;
  const me = snapshot.you as PlayerIndex;
  const opp = names[me === 0 ? 1 : 0];
  if (g.finished) return { text: g.draw ? 'It’s a draw!' : g.winner === me ? 'You won!' : `${names[g.winner!]} won`, mine: false };
  switch (snapshot.gameType) {
    case 'battleship': {
      const v = snapshot.game as BattleshipView;
      if (v.phase === 'placement') return v.boards[me].placed ? { text: `Waiting for ${opp} to deploy…`, mine: false } : { text: 'Deploy your fleet', mine: true };
      break;
    }
    case 'rock-paper-scissors':
    case 'rpsls': {
      const v = snapshot.game as RpsView | RpslsView;
      return v.chosen[me] ? { text: `Locked in – waiting for ${opp}…`, mine: false } : { text: 'Make your pick!', mine: true };
    }
    case 'codebreaker': {
      const v = snapshot.game as CodebreakerView;
      if (v.phase === 'setting') return v.ready[me] ? { text: `Waiting for ${opp} to set a code…`, mine: false } : { text: 'Set your secret code', mine: true };
      break;
    }
    case 'number-battle': {
      const v = snapshot.game as NumberBattleView;
      return v.bidPlaced[me] ? { text: `Waiting for ${opp}…`, mine: false } : { text: 'Play a card!', mine: true };
    }
    case 'war': {
      const v = snapshot.game as WarView;
      return v.ready[me] ? { text: `Waiting for ${opp} to flip…`, mine: false } : { text: 'Flip your card!', mine: true };
    }
    case 'blackjack': {
      const v = snapshot.game as BlackjackView;
      return v.status[me] === 'playing' ? { text: 'Hit or stand?', mine: true } : { text: `Waiting for ${opp}…`, mine: false };
    }
    case 'truth-or-dare': {
      const v = snapshot.game as TruthOrDareState;
      if (v.phase === 'perform') return v.performer === me ? { text: 'Do your challenge!', mine: true } : { text: 'Judge the challenge', mine: true };
      break;
    }
    case 'sudoku-race':
      return { text: `Race! ${(snapshot.game as SudokuView).toFill - (snapshot.game as SudokuView).progress[me]} cells to go`, mine: true };
    case 'duel-2048':
      return { text: (snapshot.game as Duel2048State).stuck[me] ? 'Board full – score locked' : 'Swipe to merge!', mine: true };
    case 'make-24':
      return { text: 'Race to make 24!', mine: true };
    case 'word-search':
      return { text: 'Race to find the words!', mine: true };
    case 'mastermind': {
      const v = snapshot.game as MastermindView;
      if (v.phase === 'setting') return v.codemaker === me ? { text: 'Create your secret code', mine: true } : { text: `${opp} is hiding a secret code…`, mine: false };
      return v.codebreaker === me ? { text: 'Crack the code!', mine: true } : { text: `${opp} is guessing…`, mine: false };
    }
  }
  if ((snapshot.game as ArcadeState).countdownMs !== undefined && g.turn === null) return { text: 'Live match – go!', mine: true };
  if (g.turn === me) return { text: 'Your turn', mine: true };
  if (g.turn !== null) return { text: `${names[g.turn]}’s turn`, mine: false };
  return { text: 'Playing', mine: false };
}

export function GameScreen({ snapshot, actions }: { snapshot: RoomSnapshot; actions: RoomActions }) {
  const navigate = useNavigate();
  const { connected } = useSocket();
  const meta = GAME_META[snapshot.gameType];
  const game = snapshot.game as BaseGameState;
  const me = snapshot.you as PlayerIndex;
  const opp: PlayerIndex = me === 0 ? 1 : 0;
  const isHost = me === 0;
  const names: [string, string] = [snapshot.players[0]?.name ?? 'Player 1', snapshot.players[1]?.name ?? 'Player 2'];
  const Board = GAME_BOARDS[snapshot.gameType];
  const finished = snapshot.status === 'finished' && game.finished;
  const [resultsHidden, setResultsHidden] = useState(false);
  const [picker, setPicker] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(names[me]);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const [diffPicker, setDiffPicker] = useState(false);
  const ai = snapshot.ai;
  const lastMatch = snapshot.history.at(-1);
  const difficultyLabel = ai ? ai.difficulty[0].toUpperCase() + ai.difficulty.slice(1) : '';

  // Show results again whenever a new match finishes.
  useEffect(() => setResultsHidden(false), [snapshot.matchNumber, finished]);

  // Single-player results go to this browser's AI stats (kept apart from multiplayer history).
  useEffect(() => {
    if (ai && finished && lastMatch && lastMatch.matchNumber === snapshot.matchNumber) recordAiMatch(snapshot.code, snapshot.gameType, lastMatch, me);
  }, [ai, finished, lastMatch, snapshot.matchNumber, snapshot.code, snapshot.gameType, me]);

  const wins = useMemo(() => {
    const w: [number, number] = [0, 0];
    for (const m of snapshot.history) if (m.winner !== null) w[m.winner]++;
    return w;
  }, [snapshot.history]);

  const scoring = SCORING_GAMES.has(snapshot.gameType);
  const baseStatus = statusLine(snapshot, names);
  // Whenever we're waiting on the computer (its turn, or its sealed pick), say so.
  const status = ai?.thinking && !baseStatus.mine && !game.finished ? { text: 'AI is thinking', mine: false, thinking: true } : baseStatus;
  // Human input is blocked while it's the AI's turn.
  const canAct = snapshot.status === 'playing' && !game.finished && connected && !(ai && game.turn === ai.seat);
  const opponentOffline = snapshot.players[opp] && !snapshot.players[opp]!.connected;

  const leave = async () => {
    await actions.leave();
    navigate('/');
  };

  const playAgain = () => actions.restart();

  /** Back to this game's mode screen (closes the single-player room). */
  const backToMenu = async () => {
    await actions.leave();
    navigate(`/play/${snapshot.gameType}${ai ? `?difficulty=${ai.difficulty}` : ''}`);
  };

  const changeDifficulty = async (d: AiDifficulty) => {
    setDiffPicker(false);
    if (d !== ai?.difficulty || finished) await actions.setDifficulty(d);
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-ink-900/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
          <div className="hidden sm:block">
            <Logo size="sm" />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:justify-center sm:gap-3">
            <GameIcon type={snapshot.gameType} size="sm" />
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold leading-tight sm:text-lg">{meta.name}</h1>
              <p className="truncate text-[11px] text-slate-400 sm:text-xs">
                Room <span className="font-mono font-semibold tracking-wider text-slate-200">{snapshot.code}</span> · Match {snapshot.matchNumber}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {meta.realtime && (
              <div className="lg:hidden">
                <ChatFab messages={snapshot.chat} me={me} onSend={actions.sendChat} disabled={!connected} opponentName={names[opp]} placement="header" />
              </div>
            )}
            <SoundToggle />
            <Button variant="danger" size="sm" className="h-10" onClick={() => setConfirmLeave(true)} icon={<LogOut className="size-4" />}>
              <span className="hidden sm:inline">Leave</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-4 px-3 pb-28 pt-3 lg:pb-6 sm:gap-5 sm:px-6 sm:py-4 lg:grid-cols-[1fr_300px]">
        <section className="min-w-0">
          {/* Players */}
          <div className="flex gap-2 sm:gap-3">
            {[0, 1].map((i) => {
              const idx = i as PlayerIndex;
              return (
                <PlayerBadge
                  key={idx}
                  index={idx}
                  player={snapshot.players[idx]}
                  isYou={me === idx}
                  active={!game.finished && game.turn === idx}
                  score={scoring ? game.scores[idx] : wins[idx]}
                  subtitle={me === idx ? 'You' : ai?.seat === idx ? 'Computer' : snapshot.players[idx]?.connected ? 'Online' : 'Offline – reconnecting'}
                  onRename={() => {
                    setNewName(names[me]);
                    setRenaming(true);
                  }}
                  align={idx === 1 ? 'right' : 'left'}
                />
              );
            })}
          </div>
          <p className="mt-1 text-center text-[10px] uppercase tracking-wider text-slate-600 sm:text-[11px]">
            {scoring ? 'Score this match' : 'Wins in this room'}
          </p>

          {/* Turn banner */}
          <div
            className={cn(
              'mx-auto mt-2 flex w-fit max-w-full items-center gap-2 truncate rounded-full px-4 py-1.5 text-sm font-semibold transition sm:mt-3',
              status.mine ? 'bg-gradient-to-r from-violet-500/30 to-indigo-500/30 text-white ring-1 ring-violet-400/50' : 'bg-white/5 text-slate-300',
            )}
            role="status"
            aria-live="polite"
          >
            {status.thinking ? (
              <Bot className="size-4 text-sky-300" />
            ) : (
              !game.finished && game.turn !== null && <span className="size-2 rounded-full" style={{ background: PLAYER_COLORS[game.turn] }} />
            )}
            {status.text}
            {status.thinking && (
              <span className="flex gap-0.5" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-bounce rounded-full bg-sky-300" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </span>
            )}
          </div>
          <button onClick={() => setHowTo(true)} className="mx-auto mt-1.5 flex items-center gap-1 text-xs text-slate-400 hover:text-white">
            <CircleHelp className="size-3.5" /> How to play
          </button>
          {opponentOffline && !game.finished && (
            <p className="mt-2 text-center text-xs text-amber-300/80">{names[opp]} is offline. Their seat is saved – the match continues when they reconnect.</p>
          )}

          {/* Board */}
          <div className="mt-3 sm:mt-4" data-board>
            <Suspense fallback={<div className="grid min-h-60 place-items-center text-sm text-slate-500">Loading board…</div>}>
              <Board view={snapshot.game} me={me} names={names} canAct={canAct} onMove={actions.move} onInput={actions.input} />
            </Suspense>
          </div>
        </section>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="glass p-3 sm:p-4">
            <h3 className="mb-2 hidden text-sm font-semibold text-slate-300 lg:block">Match controls</h3>
            {ai ? (
              <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
                <Button variant="secondary" className="w-full px-2" icon={<RotateCcw className="size-4 shrink-0" />} onClick={playAgain}>
                  Restart
                </Button>
                <Button variant="secondary" className="w-full px-2" icon={<Gauge className="size-4 shrink-0" />} onClick={() => setDiffPicker(true)} aria-label={`Change difficulty (now ${difficultyLabel})`}>
                  Level
                </Button>
                <Button variant="secondary" className="w-full px-2" icon={<House className="size-4 shrink-0" />} onClick={backToMenu}>
                  Menu
                </Button>
              </div>
            ) : isHost ? (
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                <Button variant="secondary" className="w-full" icon={<RotateCcw className="size-4" />} onClick={playAgain}>
                  Restart
                </Button>
                <Button variant="secondary" className="w-full" icon={<Gamepad2 className="size-4" />} onClick={() => setPicker(true)}>
                  Change game
                </Button>
                {snapshot.rematchRequestedBy === 1 && <p className="col-span-2 text-xs text-emerald-300 lg:col-span-1">{names[1]} wants a rematch!</p>}
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  variant="secondary"
                  className="w-full"
                  icon={<RotateCcw className="size-4" />}
                  disabled={!finished || snapshot.rematchRequestedBy === 1}
                  onClick={playAgain}
                >
                  {snapshot.rematchRequestedBy === 1 ? 'Rematch requested' : 'Request rematch'}
                </Button>
                <p className="text-xs text-slate-500">The room creator ({names[0]}) can restart or switch games.</p>
              </div>
            )}
          </div>
          <ChatCard
            className="hidden lg:block"
            messages={snapshot.chat}
            me={me}
            onSend={actions.sendChat}
            disabled={!connected}
            listClassName="h-56"
          />
          <MatchHistory history={snapshot.history} />
        </aside>
        {!meta.realtime && (
          <div className="lg:hidden">
            <ChatFab messages={snapshot.chat} me={me} onSend={actions.sendChat} disabled={!connected} opponentName={names[opp]} />
          </div>
        )}
      </main>

      {/* Results – single player */}
      {ai && finished && !resultsHidden && (
        <div className="fixed inset-0 z-[45] flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="card w-full animate-fade-up rounded-b-none p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center sm:max-w-sm sm:animate-pop sm:rounded-3xl" role="dialog" aria-label="Match results">
            <div
              className={cn(
                'mx-auto grid size-16 place-items-center rounded-2xl',
                game.draw ? 'bg-white/10 text-slate-200' : game.winner === me ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-white' : 'bg-gradient-to-br from-sky-500 to-indigo-600 text-white',
              )}
            >
              {game.winner === ai.seat ? <Bot className="size-8" /> : <Trophy className="size-8" />}
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold">{game.draw ? 'It’s a draw!' : game.winner === me ? 'You win!' : 'AI wins'}</h2>
            <p className="mt-1 text-sm text-slate-400">{lastMatch?.summary}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {([me, ai.seat] as PlayerIndex[]).map((i) => (
                <div key={i} className="rounded-2xl bg-white/[0.04] p-3">
                  <p className="text-xs text-slate-400">{i === me ? 'You' : 'AI'}</p>
                  <p className="font-display text-3xl font-bold tabular-nums" style={{ color: PLAYER_COLORS[i] }}>
                    {scoring ? game.scores[i] : wins[i]}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">{scoring ? 'score' : 'wins'}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Gauge className="size-3.5" /> {difficultyLabel}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" /> {formatDuration(lastMatch?.durationMs)}
              </span>
            </div>
            <div className="mt-6 space-y-2">
              <Button size="lg" className="w-full" icon={<RotateCcw className="size-5" />} onClick={playAgain}>
                Play again
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" icon={<Gauge className="size-4" />} onClick={() => setDiffPicker(true)}>
                  Difficulty
                </Button>
                <Button variant="secondary" icon={<House className="size-4" />} onClick={backToMenu}>
                  Game menu
                </Button>
              </div>
              <Button variant="ghost" size="sm" className="w-full" icon={<Eye className="size-4" />} onClick={() => setResultsHidden(true)}>
                View final board
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {!ai && finished && !resultsHidden && (
        <div className="fixed inset-0 z-[45] flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="card w-full animate-fade-up rounded-b-none p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center sm:max-w-sm sm:animate-pop sm:rounded-3xl">
            <div
              className={cn(
                'mx-auto grid size-16 place-items-center rounded-2xl',
                game.draw ? 'bg-white/10 text-slate-200' : game.winner === me ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-white' : 'bg-white/10 text-slate-300',
              )}
            >
              <Trophy className="size-8" />
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold">
              {game.draw ? 'It’s a draw!' : game.winner === me ? 'You win!' : `${names[game.winner!]} wins`}
            </h2>
            <p className="mt-1 text-sm text-slate-400">{snapshot.history.at(-1)?.summary}</p>
            {scoring && (
              <div className="mt-5 flex items-center justify-center gap-6">
                {[0, 1].map((i) => (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <Avatar name={names[i]} index={i as PlayerIndex} size="sm" />
                    <span className="font-display text-3xl font-bold tabular-nums" style={{ color: PLAYER_COLORS[i] }}>
                      {game.scores[i]}
                    </span>
                    <span className="max-w-24 truncate text-xs text-slate-400">{names[i]}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-6 space-y-2">
              <Button size="lg" className="w-full" icon={<RotateCcw className="size-5" />} onClick={playAgain} disabled={!isHost && snapshot.rematchRequestedBy === 1}>
                {isHost ? 'Play again' : snapshot.rematchRequestedBy === 1 ? `Waiting for ${names[0]}…` : 'Play again'}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  icon={<Gamepad2 className="size-4" />}
                  onClick={() => setPicker(true)}
                  disabled={!isHost}
                  title={isHost ? undefined : 'Only the room creator can change the game'}
                >
                  Change game
                </Button>
                <Button variant="secondary" icon={<House className="size-4" />} onClick={leave}>
                  Home
                </Button>
              </div>
              <Button variant="ghost" size="sm" className="w-full" icon={<Eye className="size-4" />} onClick={() => setResultsHidden(true)}>
                View final board
              </Button>
            </div>
          </div>
        </div>
      )}
      {finished && resultsHidden && (
        <button
          onClick={() => setResultsHidden(false)}
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-30 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 px-5 py-2.5 text-sm font-semibold shadow-xl"
        >
          Show results
        </button>
      )}

      {isHost && (
        <GamePickerModal open={picker} onClose={() => setPicker(false)} current={snapshot.gameType} onPick={(t, o) => actions.changeGame(t, o)} />
      )}

      <Modal open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Leave the room?">
        <p className="text-sm text-slate-400">
          {ai
            ? 'This ends your game against the AI.'
            : isHost
            ? 'You created this room – leaving will close it for both players.'
            : game.finished
              ? 'You’ll leave this room. The host can invite someone else.'
              : 'Leaving now forfeits the current match.'}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            Stay
          </Button>
          <Button variant="danger" onClick={leave} icon={<LogOut className="size-4" />}>
            Leave
          </Button>
        </div>
      </Modal>

      <TutorialModal game={snapshot.gameType} open={howTo} onClose={() => setHowTo(false)} />

      {ai && (
        <Modal open={diffPicker} onClose={() => setDiffPicker(false)} title="Change difficulty">
          <p className="text-sm text-slate-400">{finished ? 'A new match starts at the level you pick.' : 'Changing difficulty restarts the current match.'}</p>
          <div className="mt-4 grid gap-2">
            {AI_DIFFICULTIES.map((d) => (
              <Button key={d} variant={d === ai.difficulty ? 'primary' : 'secondary'} className="w-full justify-between" onClick={() => changeDifficulty(d)}>
                {d[0].toUpperCase() + d.slice(1)}
                {d === ai.difficulty && <span className="text-xs opacity-80">current</span>}
              </Button>
            ))}
          </div>
        </Modal>
      )}

      <Modal open={renaming} onClose={() => setRenaming(false)} title="Change your display name">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newName.trim()) actions.rename(newName.trim());
            setRenaming(false);
          }}
        >
          <input className="input" value={newName} maxLength={PLAYER_NAME_MAX} autoFocus onChange={(e) => setNewName(e.target.value)} />
          <Button type="submit" className="mt-4 w-full" disabled={!newName.trim()}>
            Save name
          </Button>
        </form>
      </Modal>
    </div>
  );
}
