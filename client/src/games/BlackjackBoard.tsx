import { BJ_TARGET_WINS, handTotal, type BlackjackView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { CardFace, Hint, Panel } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

export function BlackjackBoard({ view, me, names, canAct, onMove }: BoardProps<BlackjackView>) {
  const o = opp(me);
  const playing = canAct && view.status[me] === 'playing';
  const statusText = (p: 0 | 1) => (view.status[p] === 'bust' ? 'Bust!' : view.status[p] === 'stood' ? 'Standing' : 'Playing…');
  const last = view.last;
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <p className="text-center text-xs uppercase tracking-wider text-slate-500">Round {view.round} · first to {BJ_TARGET_WINS}</p>
      {([o, me] as const).map((p) => (
        <Panel key={p} className="mt-3">
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-semibold" style={{ color: P_COLOR[p] }}>{p === me ? 'You' : names[p]}</span>
            <span className="text-slate-400">
              {view.totals[p] !== null ? `${view.totals[p]} · ` : ''}
              {statusText(p)}
            </span>
          </div>
          <div className="flex min-h-20 flex-wrap gap-1.5">
            {view.hands[p].map((c, i) => (
              <CardFace key={i} card={c} className="animate-pop" />
            ))}
          </div>
        </Panel>
      ))}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button size="lg" disabled={!playing} onClick={() => onMove({ type: 'hit' })}>Hit</Button>
        <Button size="lg" variant="secondary" disabled={!playing} onClick={() => onMove({ type: 'stand' })}>Stand</Button>
      </div>
      <Hint className="mt-2">
        {last ? `Last round: ${last.winner === null ? 'push (draw)' : `${last.winner === me ? 'you' : names[last.winner]} won`} – ${handTotal(last.hands[me])} vs ${handTotal(last.hands[o])}` : 'Your first card is hidden from your rival.'}
      </Hint>
    </div>
  );
}
