import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameType } from '@shared/types';
import type { BoardProps } from './types';

/** Boards are code-split: each game's UI downloads only when that game is played. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Board = LazyExoticComponent<ComponentType<BoardProps<any>>>;
const load = (fn: () => Promise<ComponentType<BoardProps<any>>>): Board => lazy(() => fn().then((c) => ({ default: c })));

/** UI rendering only – rules live in shared/game-rules and are enforced by the server. */
export const GAME_BOARDS: Record<GameType, Board> = {
  'tic-tac-toe': load(() => import('./TicTacToeBoard').then((m) => m.TicTacToeBoard)),
  'dots-and-boxes': load(() => import('./DotsAndBoxesBoard').then((m) => m.DotsAndBoxesBoard)),
  sos: load(() => import('./SosBoard').then((m) => m.SosBoard)),
  'connect-four': load(() => import('./ConnectFourBoard').then((m) => m.ConnectFourBoard)),
  gomoku: load(() => import('./GomokuBoard').then((m) => m.GomokuBoard)),
  nim: load(() => import('./NimBoard').then((m) => m.NimBoard)),
  'paper-soccer': load(() => import('./PaperSoccerBoard').then((m) => m.PaperSoccerBoard)),
  battleship: load(() => import('./BattleshipBoard').then((m) => m.BattleshipBoard)),
  'rock-paper-scissors': load(() => import('./RockPaperScissorsBoard').then((m) => m.RockPaperScissorsBoard)),
  mastermind: load(() => import('./MastermindBoard').then((m) => m.MastermindBoard)),
  'reversi': load(() => import('./ReversiBoard').then((m) => m.ReversiBoard)),
  'checkers': load(() => import('./CheckersBoard').then((m) => m.CheckersBoard)),
  'chinese-checkers': load(() => import('./ChineseCheckersBoard').then((m) => m.ChineseCheckersBoard)),
  'nine-mens-morris': load(() => import('./NineMensMorrisBoard').then((m) => m.NineMensMorrisBoard)),
  'backgammon': load(() => import('./BackgammonBoard').then((m) => m.BackgammonBoard)),
  'mini-shogi': load(() => import('./MiniShogiBoard').then((m) => m.MiniShogiBoard)),
  'mancala': load(() => import('./MancalaBoard').then((m) => m.MancalaBoard)),
  'dots-race': load(() => import('./DotsRaceBoard').then((m) => m.DotsRaceBoard)),
  'hangman': load(() => import('./HangmanBoard').then((m) => m.HangmanBoard)),
  'ultimate-tic-tac-toe': load(() => import('./UltimateTicTacToeBoard').then((m) => m.UltimateTicTacToeBoard)),
  'who-is-it': load(() => import('./WhoIsItBoard').then((m) => m.WhoIsItBoard)),
  'codebreaker': load(() => import('./CodebreakerBoard').then((m) => m.CodebreakerBoard)),
  'memory-match': load(() => import('./MemoryMatchBoard').then((m) => m.MemoryMatchBoard)),
  'make-24': load(() => import('./Make24Board').then((m) => m.Make24Board)),
  'word-search': load(() => import('./WordSearchBoard').then((m) => m.WordSearchBoard)),
  'sudoku-race': load(() => import('./SudokuRaceBoard').then((m) => m.SudokuRaceBoard)),
  'duel-2048': load(() => import('./Duel2048Board').then((m) => m.Duel2048Board)),
  'number-battle': load(() => import('./NumberBattleBoard').then((m) => m.NumberBattleBoard)),
  'color-clash': load(() => import('./ColorClashBoard').then((m) => m.ColorClashBoard)),
  'war': load(() => import('./WarBoard').then((m) => m.WarBoard)),
  'blackjack': load(() => import('./BlackjackBoard').then((m) => m.BlackjackBoard)),
  'truth-or-dare': load(() => import('./TruthOrDareBoard').then((m) => m.TruthOrDareBoard)),
  'rpsls': load(() => import('./RpslsBoard').then((m) => m.RpslsBoard)),
  'pong': load(() => import('./arcade/PaddleBoards').then((m) => m.PongBoard)),
  'air-hockey': load(() => import('./arcade/PaddleBoards').then((m) => m.AirHockeyBoard)),
  'brick-breaker': load(() => import('./arcade/PaddleBoards').then((m) => m.BrickBreakerBoard)),
  'snake-duel': load(() => import('./arcade/FieldBoards').then((m) => m.SnakeDuelBoard)),
  'tank-battle': load(() => import('./arcade/FieldBoards').then((m) => m.TankBattleBoard)),
  'battle-arena': load(() => import('./arcade/FieldBoards').then((m) => m.BattleArenaBoard)),
  'racing': load(() => import('./arcade/FieldBoards').then((m) => m.RacingBoard)),
};
