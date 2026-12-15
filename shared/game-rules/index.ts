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
import { reversi } from './reversi';
import { checkers } from './checkers';
import { chineseCheckers } from './chineseCheckers';
import { nineMensMorris } from './nineMensMorris';
import { backgammon } from './backgammon';
import { miniShogi } from './miniShogi';
import { mancala } from './mancala';
import { dotsRace } from './dotsRace';
import { hangman } from './hangman';
import { ultimateTicTacToe } from './ultimateTicTacToe';
import { whoIsIt } from './whoIsIt';
import { codebreaker } from './codebreaker';
import { memoryMatch } from './memoryMatch';
import { make24 } from './make24';
import { wordSearch } from './wordSearch';
import { sudokuRace } from './sudokuRace';
import { duel2048 } from './duel2048';
import { numberBattle } from './numberBattle';
import { colorClash } from './colorClash';
import { war } from './war';
import { blackjack } from './blackjack';
import { truthOrDare } from './truthOrDare';
import { rpsls } from './rpsls';
import { pong } from './pong';
import { airHockey } from './airHockey';
import { snakeDuel } from './snakeDuel';
import { tankBattle } from './tankBattle';
import { battleArena } from './battleArena';
import { brickBreaker } from './brickBreaker';
import { racing } from './racing';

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
  reversi,
  checkers,
  'chinese-checkers': chineseCheckers,
  'nine-mens-morris': nineMensMorris,
  backgammon,
  'mini-shogi': miniShogi,
  mancala,
  'dots-race': dotsRace,
  'hangman': hangman,
  'ultimate-tic-tac-toe': ultimateTicTacToe,
  'who-is-it': whoIsIt,
  'codebreaker': codebreaker,
  'memory-match': memoryMatch,
  'make-24': make24,
  'word-search': wordSearch,
  'sudoku-race': sudokuRace,
  'duel-2048': duel2048,
  'number-battle': numberBattle,
  'color-clash': colorClash,
  'war': war,
  'blackjack': blackjack,
  'truth-or-dare': truthOrDare,
  'rpsls': rpsls,
  'pong': pong,
  'air-hockey': airHockey,
  'snake-duel': snakeDuel,
  'tank-battle': tankBattle,
  'battle-arena': battleArena,
  'brick-breaker': brickBreaker,
  'racing': racing,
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
export * from './reversi';
export * from './checkers';
export * from './chineseCheckers';
export * from './nineMensMorris';
export * from './backgammon';
export * from './miniShogi';
export * from './mancala';
export * from './cards';
export * from './dotsRace';
export * from './hangman';
export * from './ultimateTicTacToe';
export * from './whoIsIt';
export * from './codebreaker';
export * from './memoryMatch';
export * from './make24';
export * from './wordSearch';
export * from './sudokuRace';
export * from './duel2048';
export * from './numberBattle';
export * from './colorClash';
export * from './war';
export * from './blackjack';
export * from './truthOrDare';
export * from './rpsls';
export * from './arcadeCommon';
export * from './pong';
export * from './airHockey';
export * from './snakeDuel';
export * from './tankBattle';
export * from './battleArena';
export * from './brickBreaker';
export * from './racing';
