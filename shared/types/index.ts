/** Shared types used by both the client and the server. */

export const GAME_TYPES = [
  'tic-tac-toe',
  'dots-and-boxes',
  'sos',
  'connect-four',
  'gomoku',
  'nim',
  'paper-soccer',
  'battleship',
  'rock-paper-scissors',
  'mastermind',
  // Strategy & board
  'reversi',
  'checkers',
  'chinese-checkers',
  'nine-mens-morris',
  'backgammon',
  'mini-shogi',
  'mancala',
  // Casual & quick
  'dots-race',
  'hangman',
  'ultimate-tic-tac-toe',
  'who-is-it',
  'codebreaker',
  'memory-match',
  // Arcade & action (real-time)
  'pong',
  'air-hockey',
  'snake-duel',
  'tank-battle',
  'battle-arena',
  'brick-breaker',
  'racing',
  // Puzzle & math
  'make-24',
  'word-search',
  'sudoku-race',
  'duel-2048',
  'number-battle',
  // Classic & party
  'color-clash',
  'war',
  'blackjack',
  'truth-or-dare',
  'rpsls',
] as const;

export type GameType = (typeof GAME_TYPES)[number];

/** 0 = Player 1 (room creator), 1 = Player 2 (invited player). */
export type PlayerIndex = 0 | 1;

export type Scores = [number, number];

/** Fields every game state carries so the room layer can reason about turns and results generically. */
export interface BaseGameState {
  /** Whose turn it is. `null` for simultaneous phases (e.g. Rock Paper Scissors, Battleship placement). */
  turn: PlayerIndex | null;
  finished: boolean;
  winner: PlayerIndex | null;
  draw: boolean;
  scores: Scores;
  moveCount: number;
  /** Who started this match (alternates between matches). */
  starter: PlayerIndex;
  /** Seeded PRNG state for games with chance. Stripped from every client view. */
  rng?: number;
}

export type MoveResult<S> = { ok: true; state: S } | { ok: false; error: string };

export interface GameOptions {
  /** Rock Paper Scissors: best-of-N. */
  bestOf?: 3 | 5 | 10;
  /** Board-size presets for grid games. */
  size?: 'small' | 'medium' | 'large';
}

export type RoomStatus = 'waiting' | 'playing' | 'finished' | 'closed';

/** 'pvp' = two people via invite link; 'ai' = one person vs a server-side computer opponent. */
export type GameMode = 'pvp' | 'ai';
export const AI_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type AiDifficulty = (typeof AI_DIFFICULTIES)[number];

export interface AiInfo {
  difficulty: AiDifficulty;
  /** The computer seat (always Player 2). */
  seat: PlayerIndex;
  /** True while the AI has an action queued ("AI is thinking…"). */
  thinking: boolean;
}

export interface PlayerPublic {
  index: PlayerIndex;
  name: string;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  isBot?: boolean;
}

export interface MatchRecord {
  matchNumber: number;
  gameType: GameType;
  winner: PlayerIndex | null;
  winnerName: string | null;
  draw: boolean;
  scores: Scores;
  summary: string;
  finishedAt: string;
  mode?: GameMode;
  difficulty?: AiDifficulty;
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  player: PlayerIndex;
  name: string;
  text: string;
  sentAt: string;
}

/** What a client receives about a room. The `game` field is a per-player *view* with secrets removed. */
export interface RoomSnapshot {
  code: string;
  gameType: GameType;
  options: GameOptions;
  status: RoomStatus;
  matchNumber: number;
  version: number;
  players: [PlayerPublic | null, PlayerPublic | null];
  /** The viewer's own seat, or null for spectators (not currently used). */
  you: PlayerIndex | null;
  game: unknown | null;
  rematchRequestedBy: PlayerIndex | null;
  history: MatchRecord[];
  /** Most recent chat messages (oldest first). */
  chat: ChatMessage[];
  /** Present in single-player rooms. */
  ai: AiInfo | null;
  /** When the current match started (ISO), for durations. */
  matchStartedAt: string | null;
  /** Room created by random matchmaking. */
  matchmade: boolean;
  /** Matchmade rooms: both players are ready and the match starts at this time. */
  startsAt: string | null;
  /** Matchmade rooms: players must ready up before this time or the match is cancelled. */
  readyBy: string | null;
  /** Same as startsAt/readyBy but relative to when this snapshot was sent – immune to device clock skew. */
  startsInMs: number | null;
  readyInMs: number | null;
  expiresAt: string;
}

/** Lightweight public room info used on the join screen (GET /api/rooms/:code). */
export interface RoomInfo {
  code: string;
  gameType: GameType;
  status: RoomStatus;
  hostName: string | null;
  playerCount: number;
  full: boolean;
}

export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_CLOSED'
  | 'INVALID_INPUT'
  | 'INVALID_MOVE'
  | 'NOT_YOUR_TURN'
  | 'NOT_IN_ROOM'
  | 'NOT_HOST'
  | 'STALE_STATE'
  | 'GAME_NOT_ACTIVE'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'ALREADY_SEARCHING'
  | 'ALREADY_IN_MATCH'
  | 'SERVER_ERROR';

export interface RoomError {
  code: RoomErrorCode;
  message: string;
}

export type Ack<T> = (res: { ok: true; data: T } | { ok: false; error: RoomError }) => void;

export interface SessionInfo {
  roomCode: string;
  token: string;
  playerIndex: PlayerIndex;
}

/* ---------------------------- Socket.IO events ---------------------------- */

export interface ClientToServerEvents {
  create_room: (
    payload: { name: string; gameType: GameType; options?: GameOptions; mode?: GameMode; difficulty?: AiDifficulty },
    ack: Ack<{ session: SessionInfo; snapshot: RoomSnapshot }>,
  ) => void;
  join_room: (
    payload: { roomCode: string; name?: string; token?: string },
    ack: Ack<{ session: SessionInfo; snapshot: RoomSnapshot }>,
  ) => void;
  player_ready: (payload: { roomCode: string; ready: boolean }, ack?: Ack<null>) => void;
  make_move: (payload: { roomCode: string; move: unknown; version?: number }, ack?: Ack<null>) => void;
  restart_game: (payload: { roomCode: string }, ack?: Ack<null>) => void;
  change_game: (payload: { roomCode: string; gameType: GameType; options?: GameOptions }, ack?: Ack<null>) => void;
  rename: (payload: { roomCode: string; name: string }, ack?: Ack<null>) => void;
  /** Single-player rooms: change difficulty and start a fresh match. */
  set_ai_difficulty: (payload: { roomCode: string; difficulty: AiDifficulty }, ack?: Ack<null>) => void;
  leave_room: (payload: { roomCode: string }, ack?: Ack<null>) => void;
  request_game_state: (payload: { roomCode: string }, ack?: Ack<RoomSnapshot>) => void;
  send_chat: (payload: { roomCode: string; text: string }, ack?: Ack<ChatMessage>) => void;
  /** Continuous controls for real-time games (fire-and-forget). */
  game_input: (payload: { roomCode: string; input: unknown }) => void;
  /** Identify this browser (one id per browser, shared by its tabs) for presence counting. */
  presence_hello: (payload: { clientId: string }, ack?: Ack<PresenceCounts>) => void;
  /** Keep-alive plus the game this tab is currently viewing or playing (null = none). */
  presence_heartbeat: (payload: { game: GameType | null }) => void;
  /** Join the random-matchmaking queue for one game. */
  find_match: (payload: { gameType: GameType; name: string }, ack: Ack<{ queued: true; since: string; timeoutAt: string }>) => void;
  cancel_match: (payload: Record<string, never>, ack?: Ack<null>) => void;
  /** Turn down a match that was found but hasn't started yet. */
  decline_match: (payload: { roomCode: string }, ack?: Ack<null>) => void;
}

/** Live counts from real socket presence. */
export interface PresenceCounts {
  /** Unique active browsers on the whole site. */
  online: number;
  /** Unique active browsers viewing or playing each game. */
  games: Partial<Record<GameType, number>>;
  /** Players in each game's matchmaking queue. */
  searching: Partial<Record<GameType, number>>;
}

export interface MatchFoundPayload {
  gameType: GameType;
  opponent: string;
  session: SessionInfo;
  snapshot: RoomSnapshot;
}

export interface ServerToClientEvents {
  room_created: (snapshot: RoomSnapshot) => void;
  room_joined: (snapshot: RoomSnapshot) => void;
  room_updated: (snapshot: RoomSnapshot) => void;
  player_connected: (payload: { player: PlayerIndex; name: string; snapshot: RoomSnapshot }) => void;
  player_disconnected: (payload: { player: PlayerIndex; name: string; snapshot: RoomSnapshot }) => void;
  player_left: (payload: { player: PlayerIndex; name: string; snapshot: RoomSnapshot }) => void;
  game_started: (snapshot: RoomSnapshot) => void;
  game_updated: (snapshot: RoomSnapshot) => void;
  turn_changed: (payload: { turn: PlayerIndex | null }) => void;
  game_finished: (payload: { winner: PlayerIndex | null; draw: boolean; snapshot: RoomSnapshot }) => void;
  game_restarted: (snapshot: RoomSnapshot) => void;
  room_closed: (payload: { reason: string }) => void;
  /** High-frequency state for real-time (arcade) games. */
  game_tick: (payload: { code: string; matchNumber: number; game: unknown }) => void;
  chat_message: (message: ChatMessage) => void;
  room_error: (error: RoomError) => void;
  presence_counts: (counts: PresenceCounts) => void;
  match_found: (payload: MatchFoundPayload) => void;
  /** The search ended without an opponent (timeout). */
  matchmaking_timeout: (payload: { gameType: GameType }) => void;
  /** A found match fell through before starting; `requeued` = you're searching again. */
  match_cancelled: (payload: { gameType: GameType; reason: string; requeued: boolean }) => void;
}
