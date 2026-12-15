import type { DotsAndBoxesState } from '@shared/game-rules';
import { initials } from '../utils/room';
import { P_COLOR, P_FILL, type BoardProps } from './types';

const S = 10; // spacing
const PAD = 4;

export function DotsAndBoxesBoard({ view, me, names, canAct, onMove }: BoardProps<DotsAndBoxesState>) {
  const myTurn = canAct && view.turn === me;
  const n = view.size;
  const dim = n * S + PAD * 2;
  const last = view.lastMove;

  const line = (o: 'h' | 'v', r: number, c: number, owner: 0 | 1 | null) => {
    const x1 = PAD + c * S;
    const y1 = PAD + r * S;
    const x2 = o === 'h' ? x1 + S : x1;
    const y2 = o === 'v' ? y1 + S : y1;
    const isLast = last && last.orientation === o && last.row === r && last.col === c;
    return (
      <g key={`${o}-${r}-${c}`}>
        {owner !== null ? (
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={P_COLOR[owner]} strokeWidth={isLast ? 1.6 : 1.2} strokeLinecap="round" className={isLast ? 'animate-pop' : undefined} style={{ transformOrigin: `${(x1 + x2) / 2}px ${(y1 + y2) / 2}px` }} />
        ) : (
          <>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} strokeDasharray="1 1.5" />
            {myTurn && (
              <g
                className="group cursor-pointer"
                role="button"
                aria-label={`Draw ${o === 'h' ? 'horizontal' : 'vertical'} line at row ${r + 1}, column ${c + 1}`}
                onClick={() => onMove({ orientation: o, row: r, col: c })}
              >
                <rect
                  x={o === 'h' ? x1 + 1.5 : x1 - 2.5}
                  y={o === 'h' ? y1 - 2.5 : y1 + 1.5}
                  width={o === 'h' ? S - 3 : 5}
                  height={o === 'h' ? 5 : S - 3}
                  fill="transparent"
                />
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={P_COLOR[me]} strokeWidth={1.2} strokeLinecap="round" className="opacity-0 transition group-hover:opacity-60" />
              </g>
            )}
          </>
        )}
      </g>
    );
  };

  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(520px,calc(100dvh-250px))]">
      <p className="mb-3 text-center text-sm text-slate-400">Complete a box to score a point and take another turn.</p>
      <div className="rounded-3xl bg-ink-950/60 p-2 sm:p-4">
        <svg viewBox={`0 0 ${dim} ${dim}`} className="w-full touch-manipulation select-none" aria-label="Dots and boxes board">
          {view.boxes.map((row, r) =>
            row.map((owner, c) =>
              owner === null ? null : (
                <g key={`b-${r}-${c}`} className="animate-pop" style={{ transformOrigin: `${PAD + c * S + S / 2}px ${PAD + r * S + S / 2}px` }}>
                  <rect x={PAD + c * S + 0.8} y={PAD + r * S + 0.8} width={S - 1.6} height={S - 1.6} rx={1.2} fill={P_FILL[owner]} />
                  <text x={PAD + c * S + S / 2} y={PAD + r * S + S / 2 + 1.3} textAnchor="middle" fontSize="3.6" fontWeight="700" fill={P_COLOR[owner]}>
                    {initials(names[owner])}
                  </text>
                </g>
              ),
            ),
          )}
          {view.horizontal.map((row, r) => row.map((owner, c) => line('h', r, c, owner)))}
          {view.vertical.map((row, r) => row.map((owner, c) => line('v', r, c, owner)))}
          {Array.from({ length: n + 1 }, (_, r) =>
            Array.from({ length: n + 1 }, (_, c) => <circle key={`d-${r}-${c}`} cx={PAD + c * S} cy={PAD + r * S} r={1.1} fill="#e2e8f0" pointerEvents="none" />),
          )}
        </svg>
      </div>
    </div>
  );
}
