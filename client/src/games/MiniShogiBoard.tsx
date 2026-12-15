import { useEffect, useMemo, useState } from 'react';
import { HAND_TYPES, shogiActions, type HandType, type MiniShogiState, type ShogiAction, type ShogiPiece } from '@shared/game-rules';
import type { Cell } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const KANJI: Record<string, string> = { K: '王', G: '金', S: '銀', B: '角', R: '飛', P: '歩', '+S': '全', '+B': '馬', '+R': '龍', '+P': 'と' };
const NAME: Record<string, string> = { K: 'King', G: 'Gold', S: 'Silver', B: 'Bishop', R: 'Rook', P: 'Pawn', '+S': 'Promoted silver', '+B': 'Horse', '+R': 'Dragon', '+P': 'Tokin' };
const code = (p: ShogiPiece) => (p.promoted ? `+${p.t}` : p.t);

function Piece({ p, me }: { p: ShogiPiece; me: number }) {
  return (
    <span
      className={cn('absolute inset-[8%] grid place-items-center font-bold leading-none text-[clamp(14px,5vw,28px)]', p.p !== me && 'rotate-180', p.promoted ? 'text-rose-700' : 'text-slate-900')}
      style={{ clipPath: 'polygon(50% 0, 88% 18%, 100% 100%, 0 100%, 12% 18%)', background: '#fde68a', boxShadow: `inset 0 -3px 0 ${P_COLOR[p.p]}` }}
      title={NAME[code(p)]}
    >
      {KANJI[code(p)]}
    </span>
  );
}

export function MiniShogiBoard({ view, me, names, canAct, onMove }: BoardProps<MiniShogiState>) {
  const myTurn = canAct && view.turn === me;
  const actions = useMemo(() => (myTurn ? shogiActions(view, me) : []), [myTurn, view, me]);
  const [sel, setSel] = useState<{ from?: Cell; drop?: HandType } | null>(null);
  const [promoteAsk, setPromoteAsk] = useState<ShogiAction | null>(null);
  useEffect(() => {
    setSel(null);
    setPromoteAsk(null);
  }, [view.moveCount]);
  const flip = me === 1;
  const idx = Array.from({ length: 5 }, (_, i) => (flip ? 4 - i : i));
  const targets = actions.filter((a) => (sel?.from ? a.type === 'move' && a.from!.row === sel.from.row && a.from!.col === sel.from.col : sel?.drop ? a.type === 'drop' && a.piece === sel.drop : false));
  const doAction = (a: ShogiAction, promote = false) =>
    a.type === 'drop' ? onMove({ type: 'drop', piece: a.piece, to: a.to }) : onMove({ type: 'move', from: a.from, to: a.to, promote: promote || a.mustPromote });

  const hand = (p: 0 | 1) => (
    <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl bg-white/[0.04] px-2 py-1.5">
      <span className="text-xs text-slate-400">{p === me ? 'Your hand' : `${names[p]}’s hand`}:</span>
      {HAND_TYPES.filter((t) => view.hands[p][t] > 0).map((t) => (
        <button
          key={t}
          disabled={p !== me || !myTurn}
          onClick={() => setSel(sel?.drop === t ? null : { drop: t })}
          className={cn('flex items-center gap-1 rounded-lg bg-amber-200 px-2 py-1 font-bold text-slate-900', sel?.drop === t && 'ring-2 ring-emerald-400')}
          title={NAME[t]}
        >
          {KANJI[t]}
          {view.hands[p][t] > 1 && <span className="text-xs">×{view.hands[p][t]}</span>}
        </button>
      ))}
      {HAND_TYPES.every((t) => !view.hands[p][t]) && <span className="text-xs text-slate-600">empty</span>}
    </div>
  );

  return (
    <div className="mx-auto w-full min-w-[280px] max-w-[min(440px,calc(100dvh-340px))]">
      {hand(opp(me))}
      <div className="relative my-2 grid aspect-square grid-cols-5 grid-rows-5 gap-[2px] rounded-xl bg-amber-900 p-[3px] shadow-2xl">
        {idx.map((r) =>
          idx.map((c) => {
            const pc = view.board[r][c];
            const target = targets.find((a) => a.to.row === r && a.to.col === c);
            const canSelect = pc?.p === me && actions.some((a) => a.type === 'move' && a.from!.row === r && a.from!.col === c);
            const last = view.lastMove && view.lastMove.to.row === r && view.lastMove.to.col === c;
            return (
              <button
                key={`${r}-${c}`}
                disabled={!myTurn || (!target && !canSelect)}
                onClick={() => {
                  if (target) {
                    if (target.canPromote && !target.mustPromote) setPromoteAsk(target);
                    else doAction(target);
                  } else setSel({ from: { row: r, col: c } });
                }}
                aria-label={`${5 - c}${'abcde'[r]}${pc ? `, ${pc.p === me ? 'your' : 'opponent'} ${NAME[code(pc)]}` : ''}`}
                className={cn('relative min-h-0 min-w-0 rounded-[3px] bg-amber-200/90', last && 'bg-amber-300', sel?.from?.row === r && sel?.from?.col === c && 'bg-emerald-200', view.inCheck !== null && pc?.t === 'K' && pc.p === view.inCheck && 'bg-rose-300')}
              >
                {pc && <Piece p={pc} me={me} />}
                {target && <span className={cn('absolute inset-[36%] rounded-full', pc ? 'bg-rose-500/80' : 'bg-emerald-500/70')} />}
              </button>
            );
          }),
        )}
        {promoteAsk && (
          <div className="absolute inset-0 grid place-items-center rounded-xl bg-ink-950/70 backdrop-blur-sm">
            <div className="card p-4 text-center">
              <p className="mb-3 font-semibold">Promote this piece?</p>
              <div className="flex gap-2">
                <Button onClick={() => doAction(promoteAsk, true)}>Promote</Button>
                <Button variant="secondary" onClick={() => doAction(promoteAsk, false)}>Keep</Button>
              </div>
            </div>
          </div>
        )}
      </div>
      {hand(me)}
      <Hint className="mt-2">{view.inCheck === me ? 'You are in check!' : myTurn ? 'Tap a piece (or a piece in your hand), then a highlighted square.' : ' '}</Hint>
      <details className="mt-1 text-xs text-slate-500">
        <summary className="cursor-pointer">Piece moves</summary>
        <p className="mt-1 leading-relaxed">
          王 King: 1 step any way · 金 Gold: 1 step except diagonally back · 銀 Silver: 1 step diagonally or straight forward · 角 Bishop: any distance diagonally ·
          飛 Rook: any distance straight · 歩 Pawn: 1 forward. Promoted: 全 と move like Gold, 馬 Bishop + 1 straight step, 龍 Rook + 1 diagonal step. Pieces promote in the far row.
        </p>
      </details>
    </div>
  );
}
