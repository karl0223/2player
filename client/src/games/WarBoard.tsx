import { WAR_MAX_BATTLES, type WarView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { CardFace, Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

export function WarBoard({ view, me, names, canAct, onMove }: BoardProps<WarView>) {
  const o = opp(me);
  const last = view.last;
  return (
    <div className="mx-auto w-full max-w-[520px] text-center">
      <p className="text-xs uppercase tracking-wider text-slate-500">Battle {view.battles} / {WAR_MAX_BATTLES}</p>
      <div className="mt-3 grid grid-cols-2 gap-4">
        {([me, o] as const).map((p) => (
          <div key={p} className="flex flex-col items-center gap-2">
            <p className="text-sm font-semibold" style={{ color: P_COLOR[p] }}>{p === me ? 'You' : names[p]} · {view.counts[p]} cards</p>
            <div key={view.battles} className="animate-pop">
              {last ? <CardFace card={last.cards[p]} size="lg" /> : <CardFace card={null} size="lg" />}
            </div>
            <span className="text-xs text-slate-400">{view.ready[p] ? 'Ready to flip ✓' : 'Waiting…'}</span>
          </div>
        ))}
      </div>
      <Button size="lg" className="mt-5 w-full max-w-xs" disabled={!canAct || view.ready[me]} onClick={() => onMove({ type: 'flip' })}>
        {view.ready[me] ? `Waiting for ${names[o]}…` : 'Flip!'}
      </Button>
      <Hint className="mt-2">
        {last ? (last.winner === null ? 'Out of cards!' : `${last.wars ? `WAR ×${last.wars}! ` : ''}${last.winner === me ? 'You' : names[last.winner]} won ${last.won} cards.`) : 'Both players press Flip. Higher card wins.'}
      </Hint>
    </div>
  );
}
