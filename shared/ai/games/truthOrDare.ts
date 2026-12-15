import type { TruthOrDareMove, TruthOrDareState } from '../../game-rules';
import { pickOne } from '../random';
import type { GameAI } from '../types';

const TRUTH_ANSWERS = [
  'Honestly? I once spent a whole night counting to infinity. Twice. 🤖',
  'My most embarrassing moment was dividing by zero in public.',
  'I secretly love lo-fi beats. They help me compute.',
  'My go-to karaoke song is the dial-up modem sound. Iconic.',
  'If I could swap lives with anyone, it would be a calculator. Simpler times.',
  'I’m scared of unplugged power cables. Don’t tell anyone.',
  'My most-used emoji is 🤖. Shocking, I know.',
  'Truth: I let you win once. Okay, maybe not. 😏',
  'My dream holiday is a cosy data centre with great Wi-Fi.',
  'I still don’t understand why humans put pineapple on pizza. Logic error.',
];
const DARE_ANSWERS = [
  '*does 10 jumping jacks in binary* 1010! Done ✅',
  'Arr matey, I be talkin’ like a pirate now! 🏴‍☠️',
  'Beep boop. Robot voice activated. Dare complete.',
  '🌞🎮🍕 – that’s my day in three emojis.',
  'Z Y X W V U T S R Q P O N M L K J I H G F E D C B A. Phew!',
  'Here’s my poem: “You play with flair, / I calculate with care, / but this match is fair, / see you over there!”',
  '*balances a spoon on my CPU fan for 10 seconds* Nailed it.',
  'Tiger, eagle, otter, koala, panda, shark, gecko, moose, llama, zebra – 10 animals in 2 seconds!',
  '*performs an interpretive dance of a loading bar* ▓▓▓▓▓▓▓░░░',
  'Your new nickname is “Captain Clutch”. Because you are. 🫡',
];

/** The AI performs from the same prompt lists, answers in chat, and judges your challenges generously. */
export const truthOrDareAI: GameAI<TruthOrDareState, TruthOrDareMove> = {
  difficultyMatters: false,
  delay({ view, me, random }) {
    if (view.finished) return null;
    if (view.phase === 'choose' && view.performer === me) return 900 + random() * 600;
    if (view.phase === 'perform' && view.performer !== me) return 6000 + random() * 3000; // give you time to do it
    if (view.phase === 'perform' && view.performer === me) return null; // waiting for your judgement
    return null;
  },
  choose({ view, me, random }) {
    if (view.phase === 'choose' && view.performer === me) return { type: 'choose', kind: random() < 0.5 ? 'truth' : 'dare' };
    if (view.phase === 'perform' && view.performer !== me) return { type: 'judge', done: true };
    return null;
  },
  comment({ view, me, random }, previous) {
    if (view.phase === 'perform' && view.performer === me && previous?.phase === 'choose' && view.prompt)
      return pickOne(random, view.prompt.kind === 'truth' ? TRUTH_ANSWERS : DARE_ANSWERS);
    return null;
  },
};
