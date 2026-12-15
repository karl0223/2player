import { Layers } from 'lucide-react';
import { useState } from 'react';
import { CLASH_COLORS, clashPlayable, type ClashCard, type ClashColor, type ColorClashView } from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import { Hint } from './ui';
import { opp, P_COLOR, type BoardProps } from './types';

const BG: Record<ClashColor, string> = { red: 'bg-red-500', yellow: 'bg-yellow-400', green: 'bg-green-500', blue: 'bg-blue-500' };
const face = (c: ClashCard) => (c.kind === 'number' ? String(c.value) : c.kind === 'skip' ? '⊘' : c.kind === 'reverse' ? '⇄' : c.kind === 'draw2' ? '+2' : c.kind === 'wild4' ? '+4' : '★');

export function ClashCardView({ card, size = 'md', dim, onClick, disabled }: { card: ClashCard; size?: 'md' | 'lg'; dim?: boolean; onClick?: () => void; disabled?: boolean }) {
  const wild = card.color === null;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      className={cn(
        'relative grid shrink-0 place-items-center rounded-xl border-4 border-white font-display font-black text-white shadow-lg transition',
        size === 'lg' ? 'h-32 w-22 text-4xl' : 'h-24 w-16 text-2xl',
        wild ? 'bg-[conic-gradient(#ef4444_0_25%,#facc15_0_50%,#22c55e_0_75%,#3b82f6_0)]' : BG[card.color!],
        dim && 'opacity-35',
        onClick && !disabled && 'hover:-translate-y-2',
      )}
      aria-label={`${card.color ?? 'wild'} ${card.kind === 'number' ? card.value : card.kind}`}
    >
      <span className="grid size-[70%] -rotate-12 place-items-center rounded-full bg-white/90 text-[0.9em]" style={{ color: wild ? '#111827' : undefined }}>
        <span className={wild ? '' : card.color === 'yellow' ? 'text-yellow-500' : card.color === 'red' ? 'text-red-500' : card.color === 'green' ? 'text-green-600' : 'text-blue-600'}>{face(card)}</span>
      </span>
    </button>
  );
}

export function ColorClashBoard({ view, me, names, canAct, onMove }: BoardProps<ColorClashView>) {
  const myTurn = canAct && view.turn === me;
  const [wildCard, setWildCard] = useState<number | null>(null);
  const o = opp(me);
  const playable = (c: ClashCard) => myTurn && (view.drawnCard === null || view.drawnCard === c.id) && clashPlayable(c, view.top, view.color, view.hand);
  const play = (c: ClashCard) => (c.color === null ? setWildCard(c.id) : onMove({ type: 'play', card: c.id }));
  return (
    <div className="mx-auto w-full max-w-[720px]">
      <div className="flex items-center justify-center gap-1">
        {Array.from({ length: Math.min(view.handSizes[o], 12) }, (_, i) => (
          <span key={i} className="-ml-3 h-12 w-8 rounded-md border-2 border-white bg-gradient-to-br from-slate-800 to-red-900 first:ml-0" />
        ))}
        <span className="ml-2 text-sm font-semibold" style={{ color: P_COLOR[o] }}>{names[o]}: {view.handSizes[o]}{view.handSizes[o] === 1 && ' · UNO!'}</span>
      </div>
      <div className="my-4 flex items-center justify-center gap-5">
        <button
          disabled={!myTurn || view.drawnCard !== null}
          onClick={() => onMove({ type: 'draw' })}
          className="grid h-32 w-22 place-items-center rounded-xl border-4 border-white bg-gradient-to-br from-slate-800 to-red-900 text-white shadow-lg transition enabled:hover:-translate-y-1 disabled:opacity-60"
          aria-label="Draw a card"
        >
          <span className="flex flex-col items-center text-xs font-bold"><Layers className="size-7" />DRAW<span className="font-normal opacity-70">{view.deckSize}</span></span>
        </button>
        <div className="relative">
          <ClashCardView card={view.top} size="lg" />
          <span className={cn('absolute -bottom-2 -right-2 size-7 rounded-full border-4 border-ink-900', BG[view.color])} title={`Current colour: ${view.color}`} />
        </div>
      </div>
      <Hint>
        {view.lastAction ? (
          <>
            <b style={{ color: P_COLOR[view.lastAction.player] }}>{view.lastAction.player === me ? 'You' : names[view.lastAction.player]}</b> {view.lastAction.text}
          </>
        ) : null}
      </Hint>
      <div className="-mx-3 mt-2 overflow-x-auto px-3 pb-3 pt-3">
        <div className="mx-auto flex w-max gap-1.5">
          {view.hand.map((c) => (
            <ClashCardView key={c.id} card={c} onClick={() => play(c)} disabled={!playable(c)} dim={myTurn && !playable(c)} />
          ))}
        </div>
      </div>
      {view.drawnCard !== null && myTurn && (
        <div className="mt-1 flex justify-center">
          <Button variant="secondary" onClick={() => onMove({ type: 'pass' })}>Keep it & pass</Button>
        </div>
      )}
      <Hint className="mt-1">{myTurn ? (view.drawnCard !== null ? 'You drew a playable card – play it or pass.' : 'Play a matching card or draw.') : `${names[o]} is playing…`}</Hint>
      {wildCard !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/70 p-4 backdrop-blur-sm" onClick={() => setWildCard(null)}>
          <div className="card w-full max-w-xs p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 font-display text-lg font-bold">Choose a colour</p>
            <div className="grid grid-cols-2 gap-2">
              {CLASH_COLORS.map((col) => (
                <button
                  key={col}
                  onClick={() => {
                    onMove({ type: 'play', card: wildCard, color: col });
                    setWildCard(null);
                  }}
                  className={cn('h-16 rounded-2xl font-bold capitalize text-white shadow-lg', BG[col])}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
