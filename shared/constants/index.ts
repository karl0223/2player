import type { GameType } from '../types';

export type GameCategory = 'strategy' | 'casual' | 'arcade' | 'puzzle' | 'classic';

export const CATEGORIES: { id: GameCategory; name: string; short: string; description: string }[] = [
  { id: 'strategy', name: 'Strategy & Board', short: 'Strategy', description: 'Think ahead and outplay your opponent.' },
  { id: 'casual', name: 'Casual & Quick', short: 'Casual', description: 'Easy to learn, quick to play.' },
  { id: 'arcade', name: 'Arcade & Action', short: 'Arcade', description: 'Real-time reflex battles.' },
  { id: 'puzzle', name: 'Puzzle & Math', short: 'Puzzle', description: 'Race your brain against theirs.' },
  { id: 'classic', name: 'Classic & Party', short: 'Party', description: 'Cards, luck and party favourites.' },
];

export interface GameMeta {
  type: GameType;
  category: GameCategory;
  /** Extra search terms. */
  keywords?: string;
  /** Real-time game simulated by the server. */
  realtime?: boolean;
  /** Short how-to-play shown in the game. */
  howTo?: string;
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
    howTo: 'Take turns placing X and O. Three in a row – across, down or diagonally – wins.',
    category: 'casual',
    keywords: 'noughts crosses xo',
    name: 'Tic-Tac-Toe',
    description: 'The timeless 3×3 duel. Line up three Xs or Os to win.',
    duration: '1–2 min',
    accent: 'from-violet-500 to-fuchsia-500',
    icon: 'Hash',
  },
  {
    type: 'dots-and-boxes',
    howTo: 'Draw one line per turn. Completing the fourth side of a box claims it and gives you another turn. Most boxes wins.',
    category: 'casual',
    keywords: 'lines squares',
    name: 'Dots and Boxes',
    description: 'Draw lines, close boxes, and steal the board one square at a time.',
    duration: '5–8 min',
    accent: 'from-sky-500 to-indigo-500',
    icon: 'Grid3x3',
    hasOptions: true,
  },
  {
    type: 'sos',
    howTo: 'Place S or O in any empty square. Spelling S-O-S in any direction scores a point and gives you another turn.',
    category: 'casual',
    keywords: 'letters',
    name: 'SOS',
    description: 'Place S or O. Spell S-O-S in any direction to score and go again.',
    duration: '5–10 min',
    accent: 'from-amber-400 to-orange-500',
    icon: 'Type',
    hasOptions: true,
  },
  {
    type: 'connect-four',
    howTo: 'Drop a disc into a column. First to line up four – horizontally, vertically or diagonally – wins.',
    category: 'strategy',
    keywords: 'four in a row discs',
    name: 'Connect 4',
    description: 'Drop discs into a 7×6 grid. First to connect four wins.',
    duration: '3–6 min',
    accent: 'from-rose-500 to-red-500',
    icon: 'CircleDot',
  },
  {
    type: 'gomoku',
    howTo: 'Place stones on the intersections. First to make five or more in a row wins. Black moves first.',
    category: 'strategy',
    keywords: 'five in a row go stones renju',
    name: 'Gomoku',
    description: 'Black and white stones on a 15×15 board. Make five in a row.',
    duration: '5–15 min',
    accent: 'from-slate-400 to-zinc-600',
    icon: 'Circle',
  },
  {
    type: 'nim',
    howTo: 'Take one or more gems from a single pile. Whoever takes the very last gem wins.',
    category: 'puzzle',
    keywords: 'piles math',
    name: 'Nim',
    description: 'Three piles of gems. Take any amount from one pile — grab the last one to win.',
    duration: '2–4 min',
    accent: 'from-emerald-400 to-teal-500',
    icon: 'Gem',
  },
  {
    type: 'paper-soccer',
    howTo: 'Move the ball one dot at a time along unused lines. Landing on a used dot or the edge bounces – move again. Score in the top goal.',
    category: 'strategy',
    keywords: 'football pen paper',
    name: 'Paper Soccer',
    description: 'Kick the ball across a grid of dots. Bounce off lines and score a goal.',
    duration: '5–10 min',
    accent: 'from-lime-400 to-green-600',
    icon: 'Volleyball',
  },
  {
    type: 'battleship',
    howTo: 'Hide your 5 ships, then take turns firing at your rival’s grid. Sink the whole fleet to win.',
    category: 'strategy',
    keywords: 'ships navy sea',
    name: 'Battleship',
    description: 'Hide your fleet on a 10×10 sea and hunt down your rival’s ships.',
    duration: '10–20 min',
    accent: 'from-cyan-400 to-blue-600',
    icon: 'Ship',
  },
  {
    type: 'rock-paper-scissors',
    howTo: 'Rock beats scissors, scissors beats paper, paper beats rock. Both pick in secret; picks are revealed together.',
    category: 'classic',
    keywords: 'rps roshambo hand',
    name: 'Rock Paper Scissors',
    description: 'Pick in secret, reveal together. Best of 3, 5 or 10.',
    duration: '1–3 min',
    accent: 'from-pink-500 to-purple-600',
    icon: 'Scissors',
    hasOptions: true,
  },
  {
    type: 'mastermind',
    howTo: 'The codemaker hides 4 colours; the codebreaker has 10 guesses. White pegs = right colour & spot, ringed = right colour, wrong spot.',
    category: 'puzzle',
    keywords: 'colors code logic',
    name: 'Mastermind',
    description: 'One sets a secret colour code, the other cracks it with logic and clues.',
    duration: '5–10 min',
    accent: 'from-yellow-400 to-amber-600',
    icon: 'BrainCircuit',
  },
  // ───────────── Strategy & Board ─────────────
  { type: 'reversi', category: 'strategy', name: 'Reversi', description: 'Outflank and flip discs on an 8×8 board. Most discs at the end wins.', duration: '8–15 min', accent: 'from-emerald-500 to-green-700', icon: 'CircleDot', keywords: 'othello flip discs', howTo: 'Place a disc so it sandwiches a line of your opponent’s discs – they flip to your colour. If you can’t move, your turn is skipped.' },
  { type: 'checkers', category: 'strategy', name: 'Checkers', description: 'Jump and capture diagonally. Reach the far side to crown a king.', duration: '10–20 min', accent: 'from-red-500 to-rose-800', icon: 'Crown', keywords: 'draughts jump king', howTo: 'Move diagonally forward. Captures are mandatory and multi-jumps continue. Reach the last row to become a king that moves both ways.' },
  { type: 'chinese-checkers', category: 'strategy', name: 'Chinese Checkers', description: 'Hop your 10 marbles across the star into the opposite triangle.', duration: '10–20 min', accent: 'from-amber-400 to-red-500', icon: 'Star', keywords: 'halma star marbles hop', howTo: 'Move one step, or hop over any marble into an empty hole – hops can chain. First to fill the opposite triangle wins.' },
  { type: 'nine-mens-morris', category: 'strategy', name: "Nine Men's Morris", description: 'Place, move and fly your pieces. Form mills to remove rivals.', duration: '8–15 min', accent: 'from-stone-400 to-amber-700', icon: 'SquareDot', keywords: 'mill morris merels', howTo: 'Place your 9 pieces, then slide them along lines. Three in a line (a mill) removes an enemy piece. With 3 pieces left you can fly. Reduce your opponent to 2 to win.' },
  { type: 'backgammon', category: 'strategy', name: 'Backgammon', description: 'Roll the dice, hit blots and bear all 15 checkers off first.', duration: '15–25 min', accent: 'from-orange-500 to-amber-800', icon: 'Dices', keywords: 'dice tavla race', howTo: 'Roll, then move checkers by each die. A single enemy checker can be hit to the bar. Bring all checkers home, then bear them off.' },
  { type: 'mini-shogi', category: 'strategy', name: 'Mini Shogi', description: '5×5 Japanese chess with promotions and drops. Checkmate the king.', duration: '10–20 min', accent: 'from-yellow-600 to-orange-800', icon: 'Swords', keywords: 'gogo shogi japanese chess', howTo: 'Each piece moves as its symbol shows. Captured pieces join your hand and can be dropped back. Pieces promote in the last row. Checkmate wins.' },
  { type: 'mancala', category: 'strategy', name: 'Mancala', description: 'Sow seeds around the board, chain extra turns and capture.', duration: '5–10 min', accent: 'from-amber-500 to-yellow-800', icon: 'Bean', keywords: 'kalah oware sowing seeds', howTo: 'Pick a pit to sow its seeds one by one. End in your store for another turn; end in an empty pit on your side to capture. Most seeds wins.' },
  // ───────────── Casual & Quick ─────────────
  { type: 'dots-race', category: 'casual', name: 'Dots Race', description: 'Roll and race along a trail of dots full of boosts and slides.', duration: '3–6 min', accent: 'from-cyan-400 to-sky-600', icon: 'Footprints', keywords: 'dice race board ladders', howTo: 'Roll the die and move. Boost dots jump you ahead, slide dots send you back, and landing on your rival bumps them back 3. A 6 rolls again. Land exactly on 40 to win.' },
  { type: 'hangman', category: 'casual', name: 'Hangman Duel', description: 'Take turns guessing letters of a hidden word. Score for every hit.', duration: '5–8 min', accent: 'from-slate-500 to-gray-700', icon: 'Spline', keywords: 'words letters guess', howTo: 'Guess a letter: each match scores a point and you go again; a miss passes the turn. Revealing the last letter or solving the word earns a bonus. 3 words.' },
  { type: 'ultimate-tic-tac-toe', category: 'casual', name: 'Ultimate Tic-Tac-Toe', description: 'Nine boards in one. Your move decides where your rival plays next.', duration: '5–12 min', accent: 'from-violet-600 to-indigo-700', icon: 'Grid3x3', keywords: 'super meta xo', howTo: 'Win small boards to claim them; three claimed boards in a row wins. The square you pick sends your opponent to that board.' },
  { type: 'who-is-it', category: 'casual', name: 'Who Is It?', description: 'Ask yes/no questions to find your rival’s secret character.', duration: '5–10 min', accent: 'from-pink-400 to-rose-600', icon: 'ScanFace', keywords: 'guess who faces characters', howTo: 'Ask about features – non-matching characters are flipped down automatically. Make a guess when you’re sure: a wrong guess loses!' },
  { type: 'codebreaker', category: 'casual', name: 'Codebreaker Duel', description: 'Both hide a 4-digit code. Crack theirs before they crack yours.', duration: '5–10 min', accent: 'from-lime-500 to-emerald-700', icon: 'KeyRound', keywords: 'bulls cows digits code', howTo: 'Set a secret code of 4 different digits, then take turns guessing. Bulls = right digit, right place; cows = right digit, wrong place.' },
  { type: 'memory-match', category: 'casual', name: 'Memory Match Duel', description: 'Flip cards to find pairs. A match earns a point and another go.', duration: '4–8 min', accent: 'from-fuchsia-500 to-purple-700', icon: 'Copy', keywords: 'concentration pairs cards', howTo: 'Flip two cards. A pair scores and you flip again; otherwise the turn passes. Most pairs wins.' },
  // ───────────── Arcade & Action ─────────────
  { type: 'pong', category: 'arcade', realtime: true, name: 'Pong', description: 'The original. Slide your paddle and return the ball. First to 7.', duration: '2–5 min', accent: 'from-zinc-300 to-slate-600', icon: 'RectangleHorizontal', keywords: 'paddle ball tennis', howTo: 'Drag anywhere (or use ← →) to move your paddle at the bottom. The ball speeds up with every hit. First to 7 points.' },
  { type: 'air-hockey', category: 'arcade', realtime: true, name: 'Air Hockey', description: 'Smash the puck into your rival’s goal with your mallet.', duration: '3–6 min', accent: 'from-sky-400 to-cyan-700', icon: 'Disc3', keywords: 'puck table hockey', howTo: 'Drag your mallet around your half (or use the arrow keys). Hit the puck into the goal at the top. First to 7.' },
  { type: 'snake-duel', category: 'arcade', realtime: true, name: 'Snake Duel', description: 'Eat, grow and trap your rival snake. Best of 3 rounds.', duration: '3–6 min', accent: 'from-green-400 to-lime-700', icon: 'Worm', keywords: 'tron worm grow', howTo: 'Swipe, use the D-pad or arrow keys to steer. Hitting a wall or any snake body ends the round. Win 2 rounds.' },
  { type: 'tank-battle', category: 'arcade', realtime: true, name: 'Tank Battle', description: 'Drive, aim and fire ricocheting shells in a walled arena.', duration: '3–6 min', accent: 'from-lime-600 to-stone-700', icon: 'Target', keywords: 'tanks shooter bullets', howTo: 'Use the joystick (or WASD/arrows) to drive and the Fire button (or Space) to shoot. Shells bounce once. 3 hits destroys a tank; win 3 rounds.' },
  { type: 'battle-arena', category: 'arcade', realtime: true, name: 'Mini Battle Arena', description: 'Brawl in a floating ring. Strike, dash and knock your rival out.', duration: '3–6 min', accent: 'from-red-500 to-orange-600', icon: 'Swords', keywords: 'brawl sumo fight ring', howTo: 'Joystick or WASD to move, Attack (J/Space) to strike, Dash (K/Shift) to burst. Drop their health or knock them off the ring. First to 3 KOs.' },
  { type: 'brick-breaker', category: 'arcade', realtime: true, name: 'Brick Breaker Duel', description: 'Two paddles, one wall of bricks. Smash more bricks than your rival.', duration: '3–6 min', accent: 'from-orange-400 to-pink-600', icon: 'BrickWall', keywords: 'breakout arkanoid bricks', howTo: 'Move your paddle at the bottom. Your ball scores for every brick it breaks. Letting a ball past your paddle costs a life (3 lives). Most bricks wins.' },
  { type: 'racing', category: 'arcade', realtime: true, name: 'Mini Racing Duel', description: 'Top-down race. Three laps, one track, no brakes on bragging rights.', duration: '2–4 min', accent: 'from-yellow-400 to-red-600', icon: 'CarFront', keywords: 'race cars laps track driving', howTo: 'Hold Gas, steer with ◀ ▶ (or arrow keys / WASD). Leaving the track slows you down. First to finish 3 laps wins.' },
  // ───────────── Puzzle & Math ─────────────
  { type: 'make-24', category: 'puzzle', name: 'Make 24', description: 'Combine four numbers with + − × ÷ to make 24 before your rival.', duration: '3–8 min', accent: 'from-blue-500 to-indigo-700', icon: 'Calculator', keywords: 'math arithmetic numbers 24 game', howTo: 'Use all four numbers exactly once with + − × ÷ and brackets to make 24. First correct answer wins the round. First to 5.' },
  { type: 'word-search', category: 'puzzle', name: 'Word Search Duel', description: 'Race to find hidden words in the same letter grid.', duration: '3–8 min', accent: 'from-teal-400 to-cyan-700', icon: 'Search', keywords: 'words letters find puzzle', howTo: 'Tap the first and last letter of a word (any direction) to claim it. Most words found wins.' },
  { type: 'sudoku-race', category: 'puzzle', name: 'Sudoku Race', description: 'Same puzzle, two players. First to solve it wins.', duration: '10–25 min', accent: 'from-indigo-400 to-blue-700', icon: 'Grid3x3', keywords: 'sudoku numbers logic 9x9', howTo: 'Fill every row, column and box with 1–9. Each wrong number is a mistake – 3 mistakes and you’re out. First to finish wins.' },
  { type: 'duel-2048', category: 'puzzle', name: '2048 Duel', description: 'Side-by-side 2048. Highest score in 3 minutes – or reach 2048.', duration: '3 min', accent: 'from-amber-300 to-orange-500', icon: 'Grid2x2', keywords: '2048 tiles merge swipe', howTo: 'Swipe (or use arrow keys) to slide tiles; equal tiles merge and score. Highest score when time runs out wins – reaching 2048 wins instantly.' },
  { type: 'number-battle', category: 'puzzle', name: 'Number Battle', description: 'Secretly bid your number cards to win prizes. Outsmart, don’t outspend.', duration: '3–5 min', accent: 'from-purple-500 to-violet-800', icon: 'Binary', keywords: 'gops bidding numbers cards', howTo: 'Each round a prize (1–9) is revealed. Both secretly play one of their 1–9 cards; the higher card takes the prize. Ties roll the prize over.' },
  // ───────────── Classic & Party ─────────────
  { type: 'color-clash', category: 'classic', name: 'Color Clash', description: 'UNO-style card game: match colours or numbers and empty your hand.', duration: '5–10 min', accent: 'from-red-500 via-yellow-400 to-blue-500', icon: 'Layers', keywords: 'uno cards colors wild', howTo: 'Play a card matching the top card’s colour, number or symbol. Skip and Reverse give you another turn; +2 and Wild +4 make your rival draw. Empty your hand to win.' },
  { type: 'war', category: 'classic', name: 'War', description: 'Flip cards together – the higher card wins. Ties mean war!', duration: '3–5 min', accent: 'from-slate-400 to-red-700', icon: 'Spade', keywords: 'cards battle high card', howTo: 'Both press Flip. The higher card takes both. On a tie, each puts 3 cards face down and flips again. After 40 battles, whoever has more cards wins.' },
  { type: 'blackjack', category: 'classic', name: 'Blackjack Duel', description: 'Head-to-head 21. Hit or stand – closest without busting wins.', duration: '3–6 min', accent: 'from-emerald-600 to-green-900', icon: 'Club', keywords: '21 cards casino hit stand', howTo: 'Hit to draw, Stand to stop. Over 21 busts. Closest to 21 wins the round; your first card stays hidden from your rival. First to 3 rounds.' },
  { type: 'truth-or-dare', category: 'classic', name: 'Truth or Dare Duel', description: 'Family-friendly prompts. Your rival judges if you pulled it off.', duration: '10–20 min', accent: 'from-pink-500 to-orange-500', icon: 'PartyPopper', keywords: 'party questions fun', howTo: 'Choose Truth or Dare and complete the prompt (answer in chat or on video call). Your opponent judges. First to 5 points wins.' },
  { type: 'rpsls', category: 'classic', name: 'Rock Paper Scissors Lizard Spock', description: 'Five-way showdown. Pick in secret, reveal together.', duration: '1–3 min', accent: 'from-cyan-500 to-fuchsia-600', icon: 'Hand', keywords: 'rpsls rock paper scissors lizard spock big bang', hasOptions: true, howTo: 'Scissors cuts paper, paper covers rock, rock crushes lizard, lizard poisons Spock, Spock smashes scissors, scissors decapitates lizard, lizard eats paper, paper disproves Spock, Spock vaporizes rock, rock crushes scissors.' },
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
/** Games grouped by category, in catalogue order. */
export const gamesByCategory = (category: GameCategory) => GAMES.filter((g) => g.category === category);

export const PLAYER_LABELS = ['Player 1', 'Player 2'] as const;
export * from './tutorials';
