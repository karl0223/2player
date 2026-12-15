import { Dices } from 'lucide-react';
import { DR_BOOSTS, DR_FINISH, DR_SLIDES, type DotsRaceState } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Die } from './BackgammonBoard';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const COLS = 7;
/** Serpentine layout: dot index → grid row/col, starting bottom-left. */
const place = (i: number) => {
  const rowFromBottom = Math.floor(i / COLS);
  const inRow = i % COLS;
  return { row: Math.ceil((DR_FINISH + 1) / COLS) - 1 - rowFromBottom, col: rowFromBottom % 2 === 0 ? inRow : COLS - 1 - inRow };
};

export function DotsRaceBoard({ view, me, names, canAct, onMove }: BoardProps<DotsRaceState>) {
  const myTurn = canAct && view.turn === me;
  const rows = Math.ceil((DR_FINISH + 1) / COLS);
  return (
    <div className="mx-auto w-full max-w-[min(460px,calc((100dvh-300px)*1.1))]">
      <div className="grid gap-1 rounded-3xl bg-ink-950/60 p-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0,1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0,1fr))` }}>
        {Array.from({ length: DR_FINISH + 1 }, (_, i) => {
          const { row, col } = place(i);
          const boost = DR_BOOSTS[i];
          const slide = DR_SLIDES[i];
          const here = ([0, 1] as const).filter((p) => view.positions[p] === i);
          return (
            <div
              key={i}
              style={{ gridRow: row + 1, gridColumn: col + 1 }}
              className={cn(
                'relative grid aspect-square place-items-center rounded-full text-[10px] font-bold',
                i === DR_FINISH ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-ink-950' : boost ? 'bg-emerald-500/30 text-emerald-200' : slide ? 'bg-rose-500/30 text-rose-200' : 'bg-white/[0.07] text-slate-500',
              )}
              title={boost ? `Boost to ${boost}` : slide ? `Slide to ${slide}` : undefined}
            >
              {i === DR_FINISH ? '🏁' : boost ? `↑${boost}` : slide ? `↓${slide}` : i}
              {here.map((p, k) => (
                <span
                  key={p}
                  className="absolute size-[62%] rounded-full border-2 border-white shadow-lg transition-all duration-500"
                  style={{ background: P_COLOR[p], transform: here.length > 1 ? `translateX(${k ? 22 : -22}%)` : undefined }}
                  aria-label={`${names[p]} is on dot ${i}`}
                />
              ))}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-center gap-3">
        {view.lastRoll && <Die value={view.lastRoll.roll} />}
        <Button size="lg" disabled={!myTurn} onClick={() => onMove({ type: 'roll' })} icon={<Dices className="size-5" />}>
          {myTurn ? 'Roll the die' : `${names[opp(me)]} is rolling…`}
        </Button>
      </div>
      <Hint className="mt-2">
        {view.lastRoll ? `${view.lastRoll.player === me ? 'You' : names[view.lastRoll.player]} rolled ${view.lastRoll.roll}: ${view.lastRoll.from} → ${view.lastRoll.to}${view.lastRoll.event ? ` · ${view.lastRoll.event}` : ''}` : 'Green dots boost you ahead, red dots slide you back.'}
      </Hint>
    </div>
  );
}
