import type { GameType } from '../types';
import type { GameAI } from './types';
import { airHockeyAI } from './games/airHockey';
import { backgammonAI } from './games/backgammon';
import { battleArenaAI } from './games/battleArena';
import { battleshipAI } from './games/battleship';
import { blackjackAI } from './games/blackjack';
import { brickBreakerAI } from './games/brickBreaker';
import { checkersAI } from './games/checkers';
import { chineseCheckersAI } from './games/chineseCheckers';
import { codebreakerAI } from './games/codebreaker';
import { colorClashAI } from './games/colorClash';
import { connectFourAI } from './games/connectFour';
import { dotsAndBoxesAI } from './games/dotsAndBoxes';
import { dotsRaceAI } from './games/dotsRace';
import { duel2048AI } from './games/duel2048';
import { gomokuAI } from './games/gomoku';
import { hangmanAI } from './games/hangman';
import { make24AI } from './games/make24';
import { mancalaAI } from './games/mancala';
import { mastermindAI } from './games/mastermind';
import { memoryMatchAI } from './games/memoryMatch';
import { miniShogiAI } from './games/miniShogi';
import { nimAI } from './games/nim';
import { nineMensMorrisAI } from './games/nineMensMorris';
import { numberBattleAI } from './games/numberBattle';
import { paperSoccerAI } from './games/paperSoccer';
import { pongAI } from './games/pong';
import { racingAI } from './games/racing';
import { reversiAI } from './games/reversi';
import { rpsAI, rpslsAI } from './games/rps';
import { snakeDuelAI } from './games/snakeDuel';
import { sosAI } from './games/sos';
import { sudokuRaceAI } from './games/sudokuRace';
import { tankBattleAI } from './games/tankBattle';
import { ticTacToeAI } from './games/ticTacToe';
import { truthOrDareAI } from './games/truthOrDare';
import { ultimateTicTacToeAI } from './games/ultimateTicTacToe';
import { warAI } from './games/war';
import { whoIsItAI } from './games/whoIsIt';
import { wordSearchAI } from './games/wordSearch';

/** One AI opponent per game. Decision-making only – rules live in shared/game-rules. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_AIS: Record<GameType, GameAI<any, any>> = {
  'tic-tac-toe': ticTacToeAI,
  'dots-and-boxes': dotsAndBoxesAI,
  sos: sosAI,
  'connect-four': connectFourAI,
  gomoku: gomokuAI,
  nim: nimAI,
  'paper-soccer': paperSoccerAI,
  battleship: battleshipAI,
  'rock-paper-scissors': rpsAI,
  mastermind: mastermindAI,
  reversi: reversiAI,
  checkers: checkersAI,
  'chinese-checkers': chineseCheckersAI,
  'nine-mens-morris': nineMensMorrisAI,
  backgammon: backgammonAI,
  'mini-shogi': miniShogiAI,
  mancala: mancalaAI,
  'dots-race': dotsRaceAI,
  hangman: hangmanAI,
  'ultimate-tic-tac-toe': ultimateTicTacToeAI,
  'who-is-it': whoIsItAI,
  codebreaker: codebreakerAI,
  'memory-match': memoryMatchAI,
  pong: pongAI,
  'air-hockey': airHockeyAI,
  'snake-duel': snakeDuelAI,
  'tank-battle': tankBattleAI,
  'battle-arena': battleArenaAI,
  'brick-breaker': brickBreakerAI,
  racing: racingAI,
  'make-24': make24AI,
  'word-search': wordSearchAI,
  'sudoku-race': sudokuRaceAI,
  'duel-2048': duel2048AI,
  'number-battle': numberBattleAI,
  'color-clash': colorClashAI,
  war: warAI,
  blackjack: blackjackAI,
  'truth-or-dare': truthOrDareAI,
  rpsls: rpslsAI,
};

export const getGameAI = (t: GameType) => GAME_AIS[t];
export type { AiContext, GameAI } from './types';
