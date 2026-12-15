import type { GameType } from '../types';

export interface GameMeta {
  type: GameType;
  name: string;
  description: string;
  duration: string;
  /** Accent gradient used on cards (Tailwind classes). */
  accent: string;
  /** Lucide icon name; mapped to a component on the client. */
  icon: string;
  hasOptions?: boolean;
}

export const GAMES: GameMeta[] = [
  {
    type: 'tic-tac-toe',
    name: 'Tic-Tac-Toe',
    description: 'The timeless 3×3 duel. Line up three Xs or Os to win.',
    duration: '1–2 min',
    accent: 'from-violet-500 to-fuchsia-500',
    icon: 'Hash',
  },
  {
    type: 'dots-and-boxes',
    name: 'Dots and Boxes',
    description: 'Draw lines, close boxes, and steal the board one square at a time.',
    duration: '5–8 min',
    accent: 'from-sky-500 to-indigo-500',
    icon: 'Grid3x3',
    hasOptions: true,
  },
  {
    type: 'sos',
    name: 'SOS',
    description: 'Place S or O. Spell S-O-S in any direction to score and go again.',
    duration: '5–10 min',
    accent: 'from-amber-400 to-orange-500',
    icon: 'Type',
    hasOptions: true,
  },
  {
    type: 'connect-four',
    name: 'Connect 4',
    description: 'Drop discs into a 7×6 grid. First to connect four wins.',
    duration: '3–6 min',
    accent: 'from-rose-500 to-red-500',
    icon: 'CircleDot',
  },
  {
    type: 'gomoku',
    name: 'Gomoku',
    description: 'Black and white stones on a 15×15 board. Make five in a row.',
    duration: '5–15 min',
    accent: 'from-slate-400 to-zinc-600',
    icon: 'Circle',
  },
  {
    type: 'nim',
    name: 'Nim',
    description: 'Three piles of gems. Take any amount from one pile — grab the last one to win.',
    duration: '2–4 min',
    accent: 'from-emerald-400 to-teal-500',
    icon: 'Gem',
  },
  {
    type: 'paper-soccer',
    name: 'Paper Soccer',
    description: 'Kick the ball across a grid of dots. Bounce off lines and score a goal.',
    duration: '5–10 min',
    accent: 'from-lime-400 to-green-600',
    icon: 'Volleyball',
  },
  {
    type: 'battleship',
    name: 'Battleship',
    description: 'Hide your fleet on a 10×10 sea and hunt down your rival’s ships.',
    duration: '10–20 min',
    accent: 'from-cyan-400 to-blue-600',
    icon: 'Ship',
  },
  {
    type: 'rock-paper-scissors',
    name: 'Rock Paper Scissors',
    description: 'Pick in secret, reveal together. Best of 3, 5 or 10.',
    duration: '1–3 min',
    accent: 'from-pink-500 to-purple-600',
    icon: 'Scissors',
    hasOptions: true,
  },
  {
    type: 'mastermind',
    name: 'Mastermind',
    description: 'One sets a secret colour code, the other cracks it with logic and clues.',
    duration: '5–10 min',
    accent: 'from-yellow-400 to-amber-600',
    icon: 'BrainCircuit',
  },
];

export const GAME_META: Record<GameType, GameMeta> = Object.fromEntries(GAMES.map((g) => [g.type, g])) as Record<
  GameType,
  GameMeta
>;

export const PLAYER_NAME_MAX = 20;
export const CHAT_MESSAGE_MAX = 300;
export const CHAT_HISTORY_LIMIT = 50;
export const CHAT_QUICK_REPLIES = ['👋 Hi!', 'GG 🎉', 'Nice move! 👏', '😂', 'Rematch? 🔁', 'Hmm… 🤔'] as const;
export const ROOM_CODE_LENGTH = 6;
/** Unambiguous alphabet: no 0/O, 1/I/L. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

export const PLAYER_COLORS = ['#8b5cf6', '#38bdf8'] as const; // violet (P1), sky (P2)
export const PLAYER_LABELS = ['Player 1', 'Player 2'] as const;
