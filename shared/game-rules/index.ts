import type { GameType } from '../types';
import type { GameModule } from './common';
import { ticTacToe } from './ticTacToe';
import { dotsAndBoxes } from './dotsAndBoxes';
import { sos } from './sos';
import { connectFour } from './connectFour';
import { gomoku } from './gomoku';
import { nim } from './nim';
import { paperSoccer } from './paperSoccer';
import { battleship } from './battleship';
import { rockPaperScissors } from './rockPaperScissors';
import { mastermind } from './mastermind';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_MODULES: Record<GameType, GameModule<any, any, any>> = {
  'tic-tac-toe': ticTacToe,
  'dots-and-boxes': dotsAndBoxes,
  sos,
  'connect-four': connectFour,
  gomoku,
  nim,
  'paper-soccer': paperSoccer,
  battleship,
  'rock-paper-scissors': rockPaperScissors,
  mastermind,
};

export function getGameModule(type: GameType) {
  return GAME_MODULES[type];
}

export * from './common';
export * from './ticTacToe';
export * from './dotsAndBoxes';
export * from './sos';
export * from './connectFour';
export * from './gomoku';
export * from './nim';
export * from './paperSoccer';
export * from './battleship';
export * from './rockPaperScissors';
export * from './mastermind';
