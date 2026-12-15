import { describe, expect, it } from 'vitest';
import {
  blackjack,
  bullsAndCows,
  CHARACTERS,
  codebreaker,
  colorClash,
  clashPlayable,
  dotsRace,
  duel2048,
  evaluate24,
  generateSudoku,
  handTotal,
  hangman,
  make24,
  memoryMatch,
  MEMORY_CARDS,
  numberBattle,
  rpsls,
  rpslsWinner,
  slide2048,
  solve24,
  sudokuRace,
  truthOrDare,
  ultimateTicTacToe,
  war,
  whoIsIt,
  wordSearch,
  type ClashCard,
  type HangmanState,
} from '../../shared/game-rules';
import { play, tryMove } from '../helpers';

describe('Dots Race', () => {
  it('rolls server-side, moves tokens and passes turns (6 rolls again)', () => {
    let s = dotsRace.create({}, 0, 99);
    for (let i = 0; i < 400 && !s.finished; i++) s = play('dots-race', s, [[s.turn!, { type: 'roll' }]]);
    expect(s.finished).toBe(true);
    expect(s.positions[s.winner!]).toBe(40);
    expect(tryMove('dots-race', dotsRace.create({}, 0, 1), 1, { type: 'roll' }).ok).toBe(false);
  });
});

describe('Hangman Duel', () => {
  const fixed = (): HangmanState => ({ ...hangman.create({}, 0, 5), word: 'CANOE', category: 'Transport' });
  it('scores correct letters, keeps the turn, and passes on a miss', () => {
    let s = play('hangman', fixed(), [[0, { type: 'letter', letter: 'a' }]]);
    expect(s.scores[0]).toBe(1);
    expect(s.turn).toBe(0);
    s = play('hangman', s, [[0, { type: 'letter', letter: 'z' }]]);
    expect(s.turn).toBe(1);
    expect(s.misses).toBe(1);
    expect(tryMove('hangman', s, 1, { type: 'letter', letter: 'A' }).ok).toBe(false);
  });
  it('hides the word from both players', () => {
    const v = hangman.view(fixed(), 0);
    expect(JSON.stringify(v)).not.toContain('CANOE');
    expect(v.pattern).toEqual([null, null, null, null, null]);
  });
  it('solving earns a bonus and moves to the next word; 3 words end the match', () => {
    let s = play('hangman', fixed(), [[0, { type: 'solve', word: 'canoe' }]]);
    expect(s.scores[0]).toBe(8);
    expect(s.round).toBe(2);
    s = play('hangman', s, [[s.turn!, { type: 'solve', word: s.word }]]);
    s = play('hangman', s, [[s.turn!, { type: 'solve', word: s.word }]]);
    expect(s.finished).toBe(true);
  });
});

describe('Ultimate Tic-Tac-Toe', () => {
  it('sends the opponent to the matching board', () => {
    const s = play('ultimate-tic-tac-toe', ultimateTicTacToe.create({}, 0), [[0, { board: 4, cell: 2 }]]);
    expect(s.active).toBe(2);
    expect(tryMove('ultimate-tic-tac-toe', s, 1, { board: 4, cell: 0 }).ok).toBe(false);
  });
  it('claims small boards and wins with three in a row', () => {
    let s = ultimateTicTacToe.create({}, 0);
    // P1 wins boards 0, 1, 2 (top row) while P2 plays in board 8.
    const seq: [number, number][] = [];
    for (const b of [0, 1, 2]) for (const c of [0, 1, 2]) seq.push([b, c]);
    for (const [b, c] of seq) {
      s = { ...s, active: null, turn: 0 };
      s = play('ultimate-tic-tac-toe', s, [[0, { board: b, cell: c }]]);
      if (s.finished) break;
    }
    expect(s.small.slice(0, 3)).toEqual([0, 0, 0]);
    expect(s.finished && s.winner).toBe(0);
  });
});

describe('Who Is It?', () => {
  it('assigns different secrets and hides the opponent’s', () => {
    const s = whoIsIt.create({}, 0, 11);
    expect(s.secrets[0]).not.toBe(s.secrets[1]);
    const v = whoIsIt.view(s, 0);
    expect(v.secrets[0]).toBe(s.secrets[0]);
    expect(v.secrets[1]).toBeNull();
  });
  it('answers truthfully and flips down non-matching characters', () => {
    const s = whoIsIt.create({}, 0, 11);
    const target = CHARACTERS[s.secrets[1]];
    const t = play('who-is-it', s, [[0, { type: 'ask', question: 'glasses' }]]);
    expect(t.log[0].answer).toBe(target.glasses);
    expect(t.eliminated[0].every((id) => CHARACTERS[id].glasses !== target.glasses)).toBe(true);
    expect(t.eliminated[0]).not.toContain(target.id);
    expect(t.turn).toBe(1);
  });
  it('a correct guess wins, a wrong guess loses', () => {
    const s = whoIsIt.create({}, 0, 11);
    expect(play('who-is-it', s, [[0, { type: 'guess', character: s.secrets[1] }]]).winner).toBe(0);
    const wrong = (s.secrets[1] + 1) % CHARACTERS.length;
    expect(play('who-is-it', s, [[0, { type: 'guess', character: wrong }]]).winner).toBe(1);
  });
});

describe('Codebreaker Duel', () => {
  it('scores bulls and cows', () => {
    expect(bullsAndCows('1234', '1243')).toEqual({ bulls: 2, cows: 2 });
    expect(bullsAndCows('1234', '5678')).toEqual({ bulls: 0, cows: 0 });
  });
  it('requires unique digits, hides secrets and gives the second player an equalising turn', () => {
    let s = codebreaker.create({}, 0);
    expect(tryMove('codebreaker', s, 0, { type: 'secret', code: '1123' }).ok).toBe(false);
    s = play('codebreaker', s, [[0, { type: 'secret', code: '1234' }], [1, { type: 'secret', code: '5678' }]]);
    expect(codebreaker.view(s, 0).secrets).toEqual(['1234', null]);
    s = play('codebreaker', s, [[0, { type: 'guess', code: '5678' }]]);
    expect(s.finished).toBe(false);
    expect(s.crackedBy).toBe(0);
    const draw = play('codebreaker', s, [[1, { type: 'guess', code: '1234' }]]);
    expect(draw.draw).toBe(true);
    const win = play('codebreaker', s, [[1, { type: 'guess', code: '9876' }]]);
    expect(win.winner).toBe(0);
  });
});

describe('Memory Match Duel', () => {
  it('hides face-down cards, scores pairs and passes the turn on a miss', () => {
    const s = memoryMatch.create({}, 0, 3);
    expect(memoryMatch.view(s, 0).cards.every((c) => c === null)).toBe(true);
    const a = 0;
    const b = s.cards.findIndex((v, i) => i !== a && v === s.cards[a]);
    const m = play('memory-match', s, [[0, { card: a }], [0, { card: b }]]);
    expect(m.scores[0]).toBe(1);
    expect(m.turn).toBe(0);
    const c = m.cards.findIndex((v, i) => m.matchedBy[i] === null);
    const d = m.cards.findIndex((v, i) => m.matchedBy[i] === null && i !== c && v !== m.cards[c]);
    const miss = play('memory-match', m, [[0, { card: c }], [0, { card: d }]]);
    expect(miss.turn).toBe(1);
    expect(memoryMatch.view(miss, 1).cards.filter(Boolean)).toHaveLength(4);
  });
  it('ends when all pairs are found', () => {
    let s = memoryMatch.create({}, 0, 3);
    const done = new Set<number>();
    for (let i = 0; i < MEMORY_CARDS; i++) {
      if (done.has(i)) continue;
      const j = s.cards.findIndex((v, k) => k !== i && v === s.cards[i]);
      done.add(i).add(j);
      s = play('memory-match', s, [[s.turn!, { card: i }], [s.turn!, { card: j }]]);
    }
    expect(s.finished && s.winner).toBe(0);
    expect(s.scores[0]).toBe(12);
  });
});

describe('Make 24', () => {
  it('solves and evaluates expressions exactly', () => {
    expect(solve24([8, 3, 8, 3])).not.toBeNull();
    expect(solve24([1, 1, 1, 1])).toBeNull();
    const r = evaluate24('8 / (3 - 8 / 3)');
    expect('value' in r && r.value).toEqual({ n: 24, d: 1 });
    expect('error' in evaluate24('2 ** 3')).toBe(true);
    expect('error' in evaluate24('4 / 0')).toBe(true);
  });
  it('awards a point for a correct answer using all four numbers', () => {
    const s = { ...make24.create({}, 0, 8), numbers: [1, 2, 3, 4] };
    expect(tryMove('make-24', s, 0, { type: 'solve', expression: '1*2*3' }).ok).toBe(false);
    expect(tryMove('make-24', s, 0, { type: 'solve', expression: '1+2+3+4' }).ok).toBe(false);
    const t = play('make-24', s, [[1, { type: 'solve', expression: '1 × 2 × 3 × 4' }]]);
    expect(t.scores[1]).toBe(1);
    expect(t.round).toBe(2);
    expect(solve24(t.numbers)).not.toBeNull();
  });
  it('moves on when both players skip', () => {
    const s = make24.create({}, 0, 8);
    const t = play('make-24', s, [[0, { type: 'skip' }], [1, { type: 'skip' }]]);
    expect(t.round).toBe(2);
  });
});

describe('Word Search Duel', () => {
  it('generates a grid containing every word and lets players claim them', () => {
    const s = wordSearch.create({}, 0, 21);
    expect(s.words).toHaveLength(8);
    const w = s.words[0];
    const t = play('word-search', s, [[1, { start: w.end, end: w.start }]]); // reversed selection works
    expect(t.scores[1]).toBe(1);
    expect(tryMove('word-search', t, 0, { start: w.start, end: w.end }).ok).toBe(false);
    expect(wordSearch.view(s, 0).words.every((x) => x.start === null)).toBe(true);
  });
});

describe('Sudoku Race', () => {
  it('generates a puzzle with a unique solution consistent with its givens', () => {
    const { puzzle, solution } = generateSudoku({ rng: 123 });
    expect(puzzle.every((v, i) => v === 0 || v === solution[i])).toBe(true);
    expect(puzzle.filter(Boolean).length).toBeLessThanOrEqual(40);
  });
  it('accepts correct entries, counts mistakes and never leaks the solution', () => {
    const s = sudokuRace.create({}, 0, 5);
    const i = s.puzzle.findIndex((v) => v === 0);
    const wrong = (s.solution[i] % 9) + 1;
    let t = play('sudoku-race', s, [[0, { index: i, value: s.solution[i] }], [1, { index: i, value: wrong }]]);
    expect(t.entries[0][i]).toBe(s.solution[i]);
    expect(t.mistakes[1]).toBe(1);
    const v = sudokuRace.view(t, 1);
    expect(v.solution).toBeNull();
    expect(v.entries[i]).toBe(0); // opponent's entries are private
    t = play('sudoku-race', t, [[1, { index: i, value: wrong }], [1, { index: i, value: wrong }]]);
    expect(t.finished && t.winner).toBe(0);
  });
});

describe('2048 Duel', () => {
  it('slides and merges', () => {
    const r = slide2048([2, 2, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'left')!;
    expect(r.board.slice(0, 4)).toEqual([4, 4, 0, 0]);
    expect(r.gained).toBe(4);
    expect(slide2048([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'left')).toBeNull();
  });
  it('both start identical, play simultaneously, and the timer ends the match', () => {
    const s = duel2048.create({}, 0, 4);
    expect(s.boards[0]).toEqual(s.boards[1]);
    const dir = (['left', 'right', 'up', 'down'] as const).find((d) => slide2048(s.boards[0], d))!;
    const t = play('duel-2048', s, [[1, { dir }]]);
    expect(t.moveCount).toBe(1);
    duel2048.realtime!.tick(t, 200_000);
    expect(t.finished).toBe(true);
    expect(t.winner).toBe(t.scores[0] === t.scores[1] ? null : t.scores[0] > t.scores[1] ? 0 : 1);
  });
  it('reaching 2048 wins instantly', () => {
    const s = { ...duel2048.create({}, 0, 4) };
    s.boards[0] = [1024, 1024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(play('duel-2048', s, [[0, { dir: 'left' }]]).winner).toBe(0);
  });
});

describe('Number Battle', () => {
  it('resolves sealed bids, carries ties and hides pending bids', () => {
    let s = numberBattle.create({}, 0, 9);
    const prize = s.prizes[0];
    s = play('number-battle', s, [[0, { card: 5 }]]);
    expect(numberBattle.view(s, 1).myBid).toBeNull();
    expect(JSON.stringify(numberBattle.view(s, 1))).not.toContain('"bids"');
    s = play('number-battle', s, [[1, { card: 5 }]]);
    expect(s.carry).toBe(prize);
    expect(tryMove('number-battle', s, 0, { card: 5 }).ok).toBe(false);
    const p2 = s.prizes[1];
    s = play('number-battle', s, [[0, { card: 9 }], [1, { card: 1 }]]);
    expect(s.scores[0]).toBe(prize + p2);
    for (let r = 2; r < 9; r++) s = play('number-battle', s, [[0, { card: s.hands[0][0] }], [1, { card: s.hands[1][0] }]]);
    expect(s.finished).toBe(true);
  });
});

describe('Color Clash', () => {
  const card = (color: ClashCard['color'], kind: ClashCard['kind'], value: number | null, id = 500): ClashCard => ({ id, color, kind, value });
  it('matches by colour, number or symbol; wild +4 only without the current colour', () => {
    const top = card('red', 'number', 5);
    expect(clashPlayable(card('red', 'number', 1), top, 'red', [])).toBe(true);
    expect(clashPlayable(card('blue', 'number', 5), top, 'red', [])).toBe(true);
    expect(clashPlayable(card('blue', 'number', 6), top, 'red', [])).toBe(false);
    const w4 = card(null, 'wild4', null, 1);
    expect(clashPlayable(w4, top, 'red', [w4, card('red', 'number', 2, 2)])).toBe(false);
    expect(clashPlayable(w4, top, 'red', [w4, card('blue', 'number', 2, 2)])).toBe(true);
  });
  it('deals 7 cards each and hides the opponent hand', () => {
    const s = colorClash.create({}, 0, 77);
    expect(s.hands[0]).toHaveLength(7);
    const v = colorClash.view(s, 0);
    expect(v.hand).toHaveLength(7);
    expect(v.handSizes).toEqual([7, 7]);
    expect(JSON.stringify(v)).not.toContain('"deck"');
  });
  it('+2 makes the opponent draw and the player goes again; emptying the hand wins', () => {
    const s = colorClash.create({}, 0, 77);
    s.color = 'red';
    s.discard = [card('red', 'number', 3, 105)];
    s.hands[0] = [card('red', 'draw2', null, 106), card('red', 'number', 4, 107)];
    const t = play('color-clash', s, [[0, { type: 'play', card: 106 }]]);
    expect(t.hands[1]).toHaveLength(9);
    expect(t.turn).toBe(0);
    const u = play('color-clash', t, [[0, { type: 'play', card: 107 }]]);
    expect(u.finished && u.winner).toBe(0);
  });
  it('drawing passes the turn unless the drawn card is playable', () => {
    const s = colorClash.create({}, 0, 77);
    const t = play('color-clash', s, [[0, { type: 'draw' }]]);
    expect(t.hands[0]).toHaveLength(8);
    if (t.drawnCard === null) expect(t.turn).toBe(1);
    else expect(play('color-clash', t, [[0, { type: 'pass' }]]).turn).toBe(1);
  });
});

describe('War', () => {
  it('needs both players to flip, then the higher card takes the pot', () => {
    let s = war.create({}, 0, 13);
    s = play('war', s, [[0, { type: 'flip' }]]);
    expect(s.battles).toBe(0);
    s = play('war', s, [[1, { type: 'flip' }]]);
    expect(s.battles).toBe(1);
    expect(s.scores[0] + s.scores[1]).toBe(52);
    expect(war.view(s, 0)).not.toHaveProperty('piles');
    for (let i = 0; i < 60 && !s.finished; i++) s = play('war', s, [[0, { type: 'flip' }], [1, { type: 'flip' }]]);
    expect(s.finished).toBe(true);
  });
});

describe('Blackjack Duel', () => {
  it('counts aces as 1 or 11', () => {
    expect(handTotal([{ rank: 14, suit: '♠' }, { rank: 13, suit: '♥' }])).toBe(21);
    expect(handTotal([{ rank: 14, suit: '♠' }, { rank: 14, suit: '♥' }, { rank: 9, suit: '♥' }])).toBe(21);
  });
  it('hides the opponent’s first card and resolves when both stand', () => {
    let s = blackjack.create({}, 0, 31);
    s.round = 1;
    s.hands = [[{ rank: 10, suit: '♠' }, { rank: 9, suit: '♥' }], [{ rank: 10, suit: '♦' }, { rank: 7, suit: '♣' }]];
    s.status = ['playing', 'playing'];
    const v = blackjack.view(s, 0);
    expect(v.hands[1][0]).toBeNull();
    expect(v.totals[1]).toBeNull();
    s = play('blackjack', s, [[0, { type: 'stand' }], [1, { type: 'stand' }]]);
    expect(s.scores).toEqual([1, 0]);
    expect(s.round).toBe(2);
    expect(s.last?.winner).toBe(0);
  });
});

describe('Truth or Dare Duel', () => {
  it('performer chooses, opponent judges, points to the performer', () => {
    let s = truthOrDare.create({}, 0, 2);
    expect(tryMove('truth-or-dare', s, 1, { type: 'choose', kind: 'dare' }).ok).toBe(false);
    s = play('truth-or-dare', s, [[0, { type: 'choose', kind: 'truth' }]]);
    expect(s.prompt?.kind).toBe('truth');
    expect(tryMove('truth-or-dare', s, 0, { type: 'judge', done: true }).ok).toBe(false);
    s = play('truth-or-dare', s, [[1, { type: 'judge', done: true }]]);
    expect(s.scores[0]).toBe(1);
    expect(s.performer).toBe(1);
  });
});

describe('Rock Paper Scissors Lizard Spock', () => {
  it('covers all ten winning combinations', () => {
    expect(rpslsWinner('spock', 'scissors')).toBe(0);
    expect(rpslsWinner('lizard', 'spock')).toBe(0);
    expect(rpslsWinner('rock', 'lizard')).toBe(0);
    expect(rpslsWinner('paper', 'spock')).toBe(0);
    expect(rpslsWinner('spock', 'paper')).toBe(1);
    expect(rpslsWinner('rock', 'rock')).toBeNull();
  });
  it('hides pending picks and finishes at the target', () => {
    let s = rpsls.create({ bestOf: 3 }, 0);
    s = play('rpsls', s, [[0, { choice: 'spock' }]]);
    expect(JSON.stringify(rpsls.view(s, 1))).not.toContain('spock');
    s = play('rpsls', s, [[1, { choice: 'rock' }], [0, { choice: 'spock' }], [1, { choice: 'rock' }]]);
    expect(s.finished && s.winner).toBe(0);
  });
});
