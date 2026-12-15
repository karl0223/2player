import type { ComponentType } from 'react';
import type { GameType } from '@shared/types';
import { BattleshipBoard } from './BattleshipBoard';
import { ConnectFourBoard } from './ConnectFourBoard';
import { DotsAndBoxesBoard } from './DotsAndBoxesBoard';
import { GomokuBoard } from './GomokuBoard';
import { MastermindBoard } from './MastermindBoard';
import { NimBoard } from './NimBoard';
import { PaperSoccerBoard } from './PaperSoccerBoard';
import { RockPaperScissorsBoard } from './RockPaperScissorsBoard';
import { SosBoard } from './SosBoard';
import { TicTacToeBoard } from './TicTacToeBoard';
import type { BoardProps } from './types';

/** UI rendering only – rules live in shared/game-rules and are enforced by the server. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_BOARDS: Record<GameType, ComponentType<BoardProps<any>>> = {
  'tic-tac-toe': TicTacToeBoard,
  'dots-and-boxes': DotsAndBoxesBoard,
  sos: SosBoard,
  'connect-four': ConnectFourBoard,
  gomoku: GomokuBoard,
  nim: NimBoard,
  'paper-soccer': PaperSoccerBoard,
  battleship: BattleshipBoard,
  'rock-paper-scissors': RockPaperScissorsBoard,
  mastermind: MastermindBoard,
};
