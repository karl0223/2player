import { useMemo } from 'react';
import { legalMoves, PS_GOAL_LEFT, PS_GOAL_RIGHT, PS_HEIGHT, PS_WIDTH, type PaperSoccerState, type Point } from '@shared/game-rules';
import { P_COLOR, type BoardProps } from './types';

const S = 10;
const PAD = 6;

export function PaperSoccerBoard({ view, me, canAct, onMove }: BoardProps<PaperSoccerState>) {
  const myTurn = canAct && view.turn === me;
  // Player 1 attacks the top goal. Flip the pitch for Player 2 so everyone attacks "up".
  const flip = me === 1;
  const pt = (p: Point) => ({ x: PAD + p.x * S, y: PAD + ((flip ? PS_HEIGHT - p.y : p.y) + 1) * S });
  const moves = useMemo(() => (myTurn ? legalMoves(view) : []), [myTurn, view]);
  const width = PS_WIDTH * S + PAD * 2;
  const height = (PS_HEIGHT + 2) * S + PAD * 2;

  const topLeft = pt({ x: 0, y: flip ? PS_HEIGHT : 0 });
  const gTop = pt({ x: PS_GOAL_LEFT, y: flip ? PS_HEIGHT + 1 : -1 });
  const gBottom = pt({ x: PS_GOAL_LEFT, y: flip ? 0 : PS_HEIGHT });
  const ball = pt(view.ball);
  const path = view.currentPath.map(pt);
  const pathColor = view.turn !== null ? P_COLOR[view.turn] : '#fff';

  return (
    <div className="mx-auto w-full min-w-[240px] max-w-[min(440px,calc((100dvh-300px)*0.7))]">
      <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-emerald-300">▲ Score in this goal</p>
      <div className="rounded-3xl bg-ink-950/60 p-2 sm:p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full touch-manipulation select-none" aria-label="Paper soccer pitch">
          {/* Pitch */}
          <rect x={topLeft.x} y={topLeft.y} width={PS_WIDTH * S} height={PS_HEIGHT * S} rx={1} fill="#14532d" />
          {Array.from({ length: PS_HEIGHT / 2 }, (_, i) => (
            <rect key={i} x={topLeft.x} y={topLeft.y + i * 2 * S} width={PS_WIDTH * S} height={S} fill="#166534" opacity={0.55} />
          ))}
          {/* Goals */}
          <rect x={gTop.x} y={gTop.y} width={(PS_GOAL_RIGHT - PS_GOAL_LEFT) * S} height={S} fill="#065f46" stroke="#6ee7b7" strokeWidth={0.6} />
          <rect x={gBottom.x} y={gBottom.y} width={(PS_GOAL_RIGHT - PS_GOAL_LEFT) * S} height={S} fill="#3f1d38" stroke="#f9a8d4" strokeWidth={0.6} />
          {/* Grid dots */}
          {Array.from({ length: PS_HEIGHT + 1 }, (_, y) =>
            Array.from({ length: PS_WIDTH + 1 }, (_, x) => {
              const p = pt({ x, y });
              return <circle key={`${x}-${y}`} cx={p.x} cy={p.y} r={0.55} fill="rgba(255,255,255,0.35)" />;
            }),
          )}
          {/* Halfway line + border */}
          <line x1={topLeft.x} y1={pt({ x: 0, y: PS_HEIGHT / 2 }).y} x2={topLeft.x + PS_WIDTH * S} y2={pt({ x: 0, y: PS_HEIGHT / 2 }).y} stroke="rgba(255,255,255,0.15)" strokeWidth={0.4} />
          <rect x={topLeft.x} y={topLeft.y} width={PS_WIDTH * S} height={PS_HEIGHT * S} fill="none" stroke="#f8fafc" strokeWidth={1} />
          {/* Goal mouths drawn open */}
          {[pt({ x: PS_GOAL_LEFT, y: 0 }), pt({ x: PS_GOAL_LEFT, y: PS_HEIGHT })].map((p, i) => (
            <line key={i} x1={p.x + 0.5} y1={p.y} x2={p.x + (PS_GOAL_RIGHT - PS_GOAL_LEFT) * S - 0.5} y2={p.y} stroke="#14532d" strokeWidth={1.4} />
          ))}
          {/* Played lines */}
          {view.edges.map((e, i) => {
            const a = pt(e.from);
            const b = pt(e.to);
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={P_COLOR[e.player]} strokeWidth={1.1} strokeLinecap="round" />;
          })}
          {/* Current turn path */}
          {path.length > 1 && (
            <polyline points={path.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={pathColor} strokeWidth={2.2} strokeOpacity={0.35} strokeLinecap="round" strokeLinejoin="round" />
          )}
          {/* Legal targets */}
          {moves.map((m) => {
            const p = pt(m);
            return (
              <g key={`${m.x},${m.y}`}>
                <line x1={ball.x} y1={ball.y} x2={p.x} y2={p.y} stroke={P_COLOR[me]} strokeWidth={0.6} strokeDasharray="1 1" opacity={0.6} pointerEvents="none" />
                <circle cx={p.x} cy={p.y} r={1.8} fill={P_COLOR[me]} opacity={0.85} className="animate-pulse" pointerEvents="none" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={3.6}
                  fill="transparent"
                  className="cursor-pointer"
                  role="button"
                  aria-label={`Kick to ${m.x}, ${m.y}`}
                  onClick={() => onMove(m)}
                />
              </g>
            );
          })}
          {/* Ball */}
          <g style={{ transform: `translate(${ball.x}px, ${ball.y}px)`, transition: 'transform 200ms ease-out' }}>
            <circle r={2.6} fill="white" stroke="#0f172a" strokeWidth={0.5} />
            <circle r={0.9} fill="#0f172a" />
          </g>
        </svg>
      </div>
      <p className="mt-2 text-center text-xs font-semibold uppercase tracking-wider text-pink-300">▼ Defend this goal</p>
      <p className="mt-3 text-center text-xs text-slate-500">
        Move along unused lines. Landing on a dot that already has a line (or the edge) bounces – you move again.
        {myTurn && moves.length > 0 && ' Tap a glowing dot.'}
      </p>
    </div>
  );
}
