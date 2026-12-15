import { GOMOKU_SIZE, type GomokuState } from '@shared/game-rules';
import type { BoardProps } from './types';

const PAD = 1;
const N = GOMOKU_SIZE;

export function GomokuBoard({ view, me, canAct, onMove }: BoardProps<GomokuState>) {
  const myTurn = canAct && view.turn === me;
  const myColor = view.black === me ? 'Black' : 'White';
  const isWin = (r: number, c: number) => view.winningLine?.some((w) => w.row === r && w.col === c) ?? false;
  const stars = [3, 7, 11];
  return (
    <div className="mx-auto w-full min-w-[300px] max-w-[min(600px,calc(100dvh-230px))]">
      <p className="mb-3 text-center text-sm text-slate-400">
        You play <span className="font-bold text-slate-100">{myColor}</span> · Black moves first
      </p>
      <svg viewBox={`0 0 ${N - 1 + PAD * 2} ${N - 1 + PAD * 2}`} className="w-full touch-manipulation rounded-2xl shadow-2xl shadow-black/40" role="grid" aria-label="Gomoku board">
        <defs>
          <radialGradient id="stone-b" cx="35%" cy="30%">
            <stop offset="0" stopColor="#64748b" />
            <stop offset="1" stopColor="#020617" />
          </radialGradient>
          <radialGradient id="stone-w" cx="35%" cy="30%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#cbd5e1" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="#d9a65b" />
        <rect width="100%" height="100%" fill="url(#stone-b)" opacity="0.04" />
        {Array.from({ length: N }, (_, i) => (
          <g key={i} stroke="#5b3a12" strokeWidth="0.05">
            <line x1={PAD} y1={PAD + i} x2={PAD + N - 1} y2={PAD + i} />
            <line x1={PAD + i} y1={PAD} x2={PAD + i} y2={PAD + N - 1} />
          </g>
        ))}
        {stars.flatMap((r) => stars.map((c) => <circle key={`${r}-${c}`} cx={PAD + c} cy={PAD + r} r="0.12" fill="#5b3a12" />))}
        {view.board.map((row, r) =>
          row.map((cell, c) => {
            const x = PAD + c;
            const y = PAD + r;
            if (cell === null) {
              return myTurn ? (
                <circle
                  key={`${r}-${c}`}
                  cx={x}
                  cy={y}
                  r="0.48"
                  fill="transparent"
                  className="cursor-pointer hover:fill-black/20"
                  role="button"
                  aria-label={`Place stone at row ${r + 1}, column ${c + 1}`}
                  onClick={() => onMove({ row: r, col: c })}
                />
              ) : null;
            }
            const black = cell === view.black;
            const last = view.lastMove?.row === r && view.lastMove?.col === c;
            return (
              <g key={`${r}-${c}`}>
                <circle cx={x + 0.04} cy={y + 0.06} r="0.44" fill="black" opacity="0.3" />
                <circle cx={x} cy={y} r="0.44" fill={`url(#stone-${black ? 'b' : 'w'})`} />
                {isWin(r, c) && <circle cx={x} cy={y} r="0.46" fill="none" stroke="#f43f5e" strokeWidth="0.09" />}
                {last && !isWin(r, c) && <circle cx={x} cy={y} r="0.12" fill={black ? '#f8fafc' : '#0f172a'} />}
              </g>
            );
          }),
        )}
      </svg>
    </div>
  );
}
