import { useEffect, useMemo, useState } from 'react';
import { CC_HOLES, ccDestinations, ccTarget, type ChineseCheckersState } from '@shared/game-rules';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { P_COLOR, type BoardProps } from './types';

const S3 = Math.sqrt(3);

export function ChineseCheckersBoard({ view, me, canAct, onMove }: BoardProps<ChineseCheckersState>) {
  const myTurn = canAct && view.turn === me;
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(null), [view.moveCount]);
  const flip = me === 1 ? -1 : 1;
  const pos = (h: { x: number; z: number }) => ({ px: flip * S3 * (h.x + h.z / 2), py: flip * 1.5 * h.z });
  const dests = useMemo(() => (sel ? ccDestinations(view.pegs, sel) : new Map<string, string[]>()), [sel, view.pegs]);
  const myTarget = useMemo(() => new Set(ccTarget(me)), [me]);
  const path = view.lastMove?.path ?? [];
  const holeBy = useMemo(() => new Map(CC_HOLES.map((h) => [h.key, h])), []);
  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(560px,calc((100dvh-250px)*0.87))]">
      <Hint className="mb-2">Fill the glowing triangle at the top with your marbles. Tap a marble, then a hole.</Hint>
      <svg viewBox="-15 -13.5 30 27" className="w-full touch-manipulation select-none" role="grid" aria-label="Chinese checkers star">
        <polygon points={[0, 1, 2, 3, 4, 5].map((i) => `${13.8 * Math.cos((i * Math.PI) / 3 - Math.PI / 2)},${13.8 * Math.sin((i * Math.PI) / 3 - Math.PI / 2)}`).join(' ')} fill="#1e1b4b" opacity="0.5" />
        {path.length > 1 && (
          <polyline points={path.map((k) => { const p = pos(holeBy.get(k)!); return `${p.px},${p.py}`; }).join(' ')} fill="none" stroke="#fbbf24" strokeWidth="0.25" strokeDasharray="0.5 0.4" opacity="0.8" />
        )}
        {CC_HOLES.map((h) => {
          const { px, py } = pos(h);
          const owner = view.pegs[h.key];
          const isDest = dests.has(h.key);
          const mine = owner === me;
          return (
            <g
              key={h.key}
              role="button"
              aria-label={`Hole ${h.key}${owner === undefined ? '' : mine ? ', your marble' : ', opponent marble'}${isDest ? ', move here' : ''}`}
              className={cn((isDest || (mine && myTurn)) && 'cursor-pointer')}
              onClick={() => {
                if (!myTurn) return;
                if (sel && isDest) onMove({ from: sel, to: h.key });
                else if (mine) setSel(h.key === sel ? null : h.key);
              }}
            >
              <circle cx={px} cy={py} r="0.95" fill="transparent" />
              <circle cx={px} cy={py} r="0.55" fill={myTarget.has(h.key) ? 'rgba(251,191,36,0.25)' : 'rgba(255,255,255,0.12)'} />
              {owner !== undefined && (
                <circle cx={px} cy={py} r="0.72" fill={P_COLOR[owner]} stroke={sel === h.key ? '#fde047' : view.lastMove?.to === h.key ? '#fff' : 'rgba(0,0,0,0.3)'} strokeWidth={sel === h.key ? 0.25 : 0.12} />
              )}
              {isDest && <circle cx={px} cy={py} r="0.4" fill="#34d399" className="animate-pulse" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
