import type { GameType } from '../types';

/** Step-by-step "How to play" guide for one game. */
export interface Tutorial {
  /** One-line objective. */
  goal: string;
  /** Ordered steps a new player follows. */
  steps: string[];
  /** Optional strategy tip. */
  tip?: string;
  /** Anything different when playing against the computer. */
  vsAi?: string;
}

export const TUTORIALS: Record<GameType, Tutorial> = {
  'tic-tac-toe': {
    goal: 'Get three of your marks in a row.',
    steps: ['Player 1 is X and moves first; Player 2 is O.', 'On your turn, tap any empty square to place your mark.', 'Three in a row across, down or diagonally wins.', 'If all nine squares fill with no line, it’s a draw.'],
    tip: 'Take the centre or a corner early, and always block a row of two.',
    vsAi: 'Hard never loses – a draw against it is a great result.',
  },
  'dots-and-boxes': {
    goal: 'Claim more boxes than your rival.',
    steps: ['Tap the gap between two neighbouring dots to draw a line.', 'Drawing the fourth side of a box claims it in your colour.', 'Claiming a box gives you another turn straight away.', 'When every line is drawn, the player with the most boxes wins.'],
    tip: 'Avoid drawing the third side of a box – it hands your rival a free point.',
  },
  sos: {
    goal: 'Spell S-O-S more times than your rival.',
    steps: ['Choose S or O with the toggle.', 'Tap an empty square to place that letter.', 'Completing S-O-S in any direction scores a point and gives you another turn.', 'When the grid is full, the higher score wins.'],
    tip: 'Don’t leave an S _ S or S O _ gap your rival can finish.',
  },
  'connect-four': {
    goal: 'Line up four discs in a row.',
    steps: ['Tap a column to drop your disc – it falls to the lowest free spot.', 'Players alternate one disc at a time.', 'Four in a row horizontally, vertically or diagonally wins.', 'A full board with no line is a draw.'],
    tip: 'The middle column is part of the most possible lines – use it.',
  },
  gomoku: {
    goal: 'Make an unbroken line of five stones.',
    steps: ['Black moves first; tap an intersection to place a stone.', 'Stones never move or get captured.', 'Five or more in a row – any direction – wins.'],
    tip: 'An open four (free at both ends) can’t be stopped. Block open threes early.',
  },
  nim: {
    goal: 'Take the very last gem.',
    steps: ['Pick one pile.', 'Choose how many gems to take from it (at least one).', 'Turns alternate; you may only take from one pile per turn.', 'Whoever takes the last gem wins.'],
    tip: 'Try to leave piles whose sizes XOR to zero – then every move your rival makes can be answered.',
    vsAi: 'Hard plays the perfect nim-sum strategy – find the winning position before it does!',
  },
  'paper-soccer': {
    goal: 'Get the ball into your rival’s goal.',
    steps: ['The ball starts on the centre dot.', 'Move it one dot in any of 8 directions along a line that hasn’t been used.', 'If the ball lands on a dot that’s already been visited, or on the edge, it bounces – move again.', 'Reach the goal you attack to win. Trap your rival so they can’t move and you win too.'],
    tip: 'Chain bounces to cover huge distances in a single turn.',
  },
  battleship: {
    goal: 'Sink all five of your rival’s ships.',
    steps: ['Place your fleet: tap to position each ship, rotate if needed, or use Random.', 'When both fleets are hidden, take turns firing at a square of the enemy grid.', 'Hits are marked red, misses white. A ship sinks when every square is hit.', 'First to sink the whole fleet wins.'],
    tip: 'After a hit, fire at the neighbouring squares to find the ship’s direction.',
    vsAi: 'The AI places its fleet at random and only knows its own hits and misses – it never sees your ships.',
  },
  'rock-paper-scissors': {
    goal: 'Win the most rounds.',
    steps: ['Pick rock, paper or scissors in secret.', 'Picks are revealed only when both players have chosen.', 'Rock beats scissors, scissors beats paper, paper beats rock.', 'Ties replay; the first to the target score wins.'],
    tip: 'People repeat patterns – watch what your rival tends to pick after a win or loss.',
    vsAi: 'The AI only learns from rounds that have already been revealed. It never sees your current pick.',
  },
  mastermind: {
    goal: 'Codebreaker: crack the code within 10 guesses. Codemaker: make it last.',
    steps: ['The codemaker hides a code of 4 colours.', 'The codebreaker builds a guess and submits it.', 'Feedback: a solid peg = right colour, right spot; a ringed peg = right colour, wrong spot.', 'Crack it within 10 guesses and the codebreaker wins; otherwise the codemaker wins. Roles swap every rematch.'],
    tip: 'Use each clue to rule codes out – every guess should be consistent with all feedback so far.',
  },
  reversi: {
    goal: 'Have the most discs on the board at the end.',
    steps: ['Place a disc so that a straight line of rival discs is sandwiched between it and another of your discs.', 'All sandwiched discs flip to your colour.', 'Legal moves are highlighted. With no legal move, your turn is skipped.', 'When neither player can move, the most discs wins.'],
    tip: 'Corners can never be flipped – avoid the squares next to them early on.',
  },
  checkers: {
    goal: 'Capture or block all your rival’s pieces.',
    steps: ['Tap a piece, then a highlighted square to move diagonally forward.', 'Jump over an adjacent rival piece to capture it – captures are mandatory.', 'After a capture, keep jumping if you can (multi-jump).', 'Reach the far row to crown a king that moves backwards too.'],
    tip: 'Keep your back row filled as long as possible to stop enemy kings.',
  },
  'chinese-checkers': {
    goal: 'Move all 10 marbles into the opposite triangle first.',
    steps: ['Tap a marble, then a highlighted hole.', 'You can step to an adjacent hole, or hop over any marble into an empty hole beyond.', 'Hops can chain together – every hole you can reach this turn is highlighted.', 'Fill the opposite triangle to win.'],
    tip: 'Build ladders of marbles you can hop along, and don’t leave stragglers behind.',
  },
  'nine-mens-morris': {
    goal: 'Reduce your rival to two pieces, or leave them with no moves.',
    steps: ['Placing phase: take turns placing your 9 pieces on empty points.', 'Moving phase: slide a piece along a line to an adjacent empty point.', 'Form a mill (three in a line) to remove one enemy piece.', 'With only 3 pieces left you may fly to any empty point.'],
    tip: 'A piece that can swing between two mills scores every turn.',
  },
  backgammon: {
    goal: 'Bear all 15 of your checkers off the board first.',
    steps: ['Tap Roll. Move checkers by the number on each die (doubles move four times).', 'You can’t land on a point with 2+ enemy checkers. Landing on a single one sends it to the bar.', 'Checkers on the bar must re-enter before anything else moves.', 'Once all your checkers are in your home board, bear them off.'],
    tip: 'Make points (two checkers together) – they’re safe and block your rival.',
    vsAi: 'The dice are rolled by the server – the AI can’t influence or see future rolls.',
  },
  'mini-shogi': {
    goal: 'Checkmate the rival king.',
    steps: ['Tap a piece to see its moves; each piece moves as its symbol shows.', 'Captured pieces join your hand – drop them back onto any empty square on a later turn.', 'Pieces reaching the far row can promote to a stronger version.', 'Put the king in check with no escape to win.'],
    tip: 'Drops are powerful – a captured piece can appear right next to the king.',
  },
  mancala: {
    goal: 'Collect the most seeds in your store.',
    steps: ['Tap one of your pits to pick up all its seeds.', 'Seeds are sown one per pit anticlockwise, including your store (but not your rival’s).', 'Last seed in your store? Take another turn.', 'Last seed in an empty pit on your side captures it plus the seeds opposite.'],
    tip: 'Count the seeds – pits that land exactly in your store are free extra turns.',
  },
  'dots-race': {
    goal: 'Land exactly on dot 40 first.',
    steps: ['Tap Roll and your token moves that many dots.', 'Boost dots jump you forward; slide dots send you back.', 'Landing on your rival bumps them back 3. A 6 rolls again.', 'You must land exactly on 40 – overshoot and you bounce back.'],
    vsAi: 'Pure luck – the AI just rolls, so difficulty doesn’t change anything here.',
  },
  hangman: {
    goal: 'Score the most points over three words.',
    steps: ['Players take turns guessing a letter.', 'Each matching letter scores a point and you guess again; a miss passes the turn.', 'Revealing the last letter or solving the whole word gives a bonus.', 'After 3 words, the higher score wins.'],
    tip: 'Start with common letters: E, A, R, T, O, N, S.',
    vsAi: 'The AI only reasons from the revealed letters and the public word list – it doesn’t know the answer.',
  },
  'ultimate-tic-tac-toe': {
    goal: 'Win three small boards in a row.',
    steps: ['The big board holds nine small tic-tac-toe boards.', 'The square you pick in a small board sends your rival to the matching small board.', 'Win a small board to claim it.', 'If you’re sent to a finished board, you may play anywhere.'],
    tip: 'Think about where your move sends your opponent, not just the square itself.',
  },
  'who-is-it': {
    goal: 'Identify your rival’s secret character first.',
    steps: ['You each get a secret character.', 'On your turn, ask a yes/no question about a feature.', 'Characters that don’t match the answer are flipped down for you.', 'Guess when you’re sure – a wrong guess loses the game!'],
    tip: 'Ask questions that split the remaining characters roughly in half.',
    vsAi: 'Answers come from the server, so the AI never sees your character – it only narrows down from public answers.',
  },
  codebreaker: {
    goal: 'Crack your rival’s 4-digit code before they crack yours.',
    steps: ['Set a secret code of 4 different digits.', 'Take turns guessing your rival’s code.', 'Bulls = right digit in the right place; cows = right digit in the wrong place.', 'First to 4 bulls wins.'],
    tip: 'Only guess codes that fit every clue you’ve seen so far.',
    vsAi: 'The AI picks a random code and deduces yours only from the bulls and cows you both see.',
  },
  'memory-match': {
    goal: 'Find the most matching pairs.',
    steps: ['Tap a card to flip it, then flip a second.', 'A pair stays face up, scores a point and you go again.', 'No match? Both flip back and the turn passes.', 'When every pair is found, the most pairs wins.'],
    tip: 'Watch your rival’s flips too – every revealed card is free information.',
    vsAi: 'The AI only remembers cards that were turned face up. Easy forgets a lot; Hard has a sharp memory.',
  },
  pong: {
    goal: 'Score 7 points first.',
    steps: ['Your paddle is at the bottom of the screen.', 'Drag anywhere, or use ← → keys, to move it.', 'Return the ball; if it gets past your rival, you score.', 'The ball speeds up with every hit.'],
    tip: 'Hitting with the edge of the paddle sends the ball at a sharper angle.',
  },
  'air-hockey': {
    goal: 'Score 7 goals first.',
    steps: ['Drag your mallet around your half of the table (or use arrow keys).', 'Strike the puck towards the goal at the top.', 'Defend your goal at the bottom.', 'First to 7 wins.'],
    tip: 'Bank shots off the side walls are hard to read.',
  },
  'snake-duel': {
    goal: 'Win 2 rounds by outlasting your rival snake.',
    steps: ['Steer by swiping, with the D-pad, or with the arrow keys.', 'Eat food to grow longer.', 'Crashing into a wall or any snake body ends the round for you.', 'Last snake alive wins the round; win 2 rounds.'],
    tip: 'Cut across your rival’s path to box them in.',
  },
  'tank-battle': {
    goal: 'Win 3 rounds by destroying the rival tank.',
    steps: ['Drive with the joystick (or WASD / arrows).', 'Tap Fire (or Space) to shoot – shells bounce off walls once.', 'Three hits destroys a tank.', 'Win 3 rounds to win the match.'],
    tip: 'Use walls for cover and bank your shots around corners.',
  },
  'battle-arena': {
    goal: 'Score 3 knock-outs.',
    steps: ['Move with the joystick or WASD.', 'Attack (J / Space) strikes a rival who is close.', 'Dash (K / Shift) gives a quick burst – great to dodge or charge in.', 'Drain their health or knock them off the ring for a KO.'],
    tip: 'Fight near the centre and push your rival towards the edge.',
  },
  'brick-breaker': {
    goal: 'Break more bricks than your rival.',
    steps: ['Move your paddle at the bottom (drag or arrow keys).', 'Each brick your ball breaks scores for you.', 'Letting your ball fall past your paddle costs a life (3 lives).', 'When the bricks or lives run out, most bricks wins.'],
  },
  racing: {
    goal: 'Finish 3 laps first.',
    steps: ['Hold Gas to accelerate.', 'Steer with ◀ ▶ (or arrow keys / WASD).', 'Leaving the track slows you down.', 'Cross the line after 3 laps to win.'],
    tip: 'Take the inside line on corners – it’s shorter.',
  },
  'make-24': {
    goal: 'Be the first to make 24, five times.',
    steps: ['Four numbers are dealt to both players.', 'Use every number exactly once with + − × ÷ and brackets.', 'Submit your expression – the first correct answer wins the round.', 'If neither can find one, both can agree to skip. First to 5 rounds.'],
    tip: 'Look for 3 × 8, 4 × 6, 2 × 12 or 48 ÷ 2.',
    vsAi: 'The AI solves the same numbers but takes time to “think”: Easy is slow, Hard is quick.',
  },
  'word-search': {
    goal: 'Find more of the hidden words than your rival.',
    steps: ['Both players share the same letter grid and word list.', 'Tap the first letter of a word, then its last letter.', 'Words can run in any direction, including diagonals and backwards.', 'A found word is yours; most words wins.'],
    vsAi: 'The AI searches the same grid at a human-like pace set by its difficulty.',
  },
  'sudoku-race': {
    goal: 'Complete the same Sudoku before your rival.',
    steps: ['Tap an empty cell, then a number 1–9.', 'Each row, column and 3×3 box must contain 1–9 once.', 'A wrong number counts as a mistake – 3 mistakes and you’re out.', 'First to fill every cell wins.'],
    tip: 'Start with rows, columns or boxes that are nearly full.',
    vsAi: 'The AI fills cells at a set pace: about 5–8 s per cell on Easy, 1–2 s on Hard.',
  },
  'duel-2048': {
    goal: 'Out-score your rival in 3 minutes – or reach 2048.',
    steps: ['Swipe (or use the arrow keys) to slide every tile.', 'Two equal tiles merge into one and add to your score.', 'A new tile appears after every move.', 'Highest score when time runs out wins; 2048 wins instantly.'],
    tip: 'Keep your biggest tile in a corner.',
  },
  'number-battle': {
    goal: 'Win the most prize points.',
    steps: ['A prize card (1–9) is revealed each round.', 'Both players secretly play one of their own 1–9 cards.', 'The higher card wins the prize; a tie rolls the prize into the next round.', 'Each card can be used once. Most prize points wins.'],
    tip: 'Don’t overspend a 9 on a small prize.',
    vsAi: 'The AI never sees your card until both are revealed.',
  },
  'color-clash': {
    goal: 'Empty your hand first.',
    steps: ['Play a card that matches the top card’s colour, number or symbol.', 'Wild cards can be played on anything – choose the new colour.', 'Skip and Reverse give you another turn; +2 and Wild +4 make your rival draw.', 'Can’t play? Draw a card.'],
    tip: 'Save Wild cards for when you’re stuck.',
    vsAi: 'The AI only sees its own hand and the cards on the table.',
  },
  war: {
    goal: 'Hold more cards after 40 battles.',
    steps: ['Both players tap Flip.', 'The higher card takes both cards.', 'A tie means war: three cards face down, then flip again for the whole pile.', 'After 40 battles, most cards wins.'],
    vsAi: 'Pure luck – difficulty doesn’t change anything here.',
  },
  blackjack: {
    goal: 'Win 3 rounds by getting closest to 21.',
    steps: ['You get two cards; your first card is hidden from your rival.', 'Hit to draw another card, or Stand to keep your total.', 'Going over 21 is a bust.', 'Closest to 21 wins the round. First to 3 rounds.'],
    tip: 'Aces count as 1 or 11 – whichever helps.',
    vsAi: 'The AI decides from its own cards and your visible ones – it can’t see your hidden card.',
  },
  'truth-or-dare': {
    goal: 'Score 5 points first.',
    steps: ['The performer chooses Truth or Dare.', 'A family-friendly prompt appears – answer it in chat or do the dare.', 'Your rival judges: done or not done.', 'Completed challenges score. First to 5.'],
    vsAi: 'The AI answers its truths in chat and judges yours fairly after a short wait.',
  },
  rpsls: {
    goal: 'Win the most rounds.',
    steps: ['Pick one of the five in secret.', 'Picks are revealed together.', 'Each choice beats two others and loses to two (see the chart).', 'First to the target score wins.'],
    vsAi: 'The AI only learns from rounds that have already been revealed.',
  },
};
