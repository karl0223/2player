import { RACE, TRACK, type RacingState } from '../../game-rules';
import { byDifficulty } from '../difficulty';
import type { GameAI } from '../types';

export const racingAI: GameAI<RacingState, never> = {
  delay: () => null,
  choose: () => null,
  control({ view, me, difficulty, random, memory }) {
    if (view.finished) return null;
    const car = view.cars[me];
    const look = byDifficulty(difficulty, 3, 4, 5);
    const target = TRACK[(car.seg + look) % RACE.SEGMENTS];
    const far = TRACK[(car.seg + look + 4) % RACE.SEGMENTS];
    const want = Math.atan2(target.y - car.y, target.x - car.x);
    const diff = Math.atan2(Math.sin(want - car.angle), Math.cos(want - car.angle));
    // Ease off for sharp corners ahead (Hard reads further ahead).
    const bend = Math.abs(Math.atan2(Math.sin(Math.atan2(far.y - target.y, far.x - target.x) - want), Math.cos(Math.atan2(far.y - target.y, far.x - target.x) - want)));
    if ((memory.noise as number | undefined) === undefined || random() < 0.05) memory.noise = (random() - 0.5) * byDifficulty(difficulty, 0.6, 0.25, 0.05);
    const steer = Math.max(-1, Math.min(1, diff * byDifficulty(difficulty, 1.6, 2.2, 2.8) + (memory.noise as number)));
    const cap = byDifficulty(difficulty, 0.62, 0.86, 1);
    const throttle = car.offTrack ? cap * 0.8 : Math.abs(diff) > 0.9 || (difficulty === 'hard' && bend > 0.9 && car.speed > 40) ? 0.3 : cap;
    return { steer, throttle };
  },
};
