import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlayingCard } from '@shared/game-rules';
import { rankLabel } from '@shared/game-rules';
import { cn } from '../utils/cn';

/** One-line helper text under/over a board; reserves its height to avoid layout jumps. */
export function Hint({ children, className }: { children?: ReactNode; className?: string }) {
  return <p className={cn('min-h-5 text-center text-sm text-slate-400', className)}>{children ?? ' '}</p>;
}

/** Rounded panel used by most boards. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('glass p-3 sm:p-4', className)}>{children}</div>;
}

const RED = new Set(['♥', '♦']);

/** A classic playing card. `null` = face down. */
export function CardFace({ card, size = 'md', className }: { card: PlayingCard | null; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const dims = size === 'sm' ? 'h-14 w-10 text-sm' : size === 'lg' ? 'h-28 w-20 text-2xl' : 'h-20 w-14 text-lg';
  if (!card)
    return (
      <div className={cn('grid place-items-center rounded-lg border border-white/20 bg-[repeating-linear-gradient(45deg,#4c1d95_0_6px,#312e81_6px_12px)] shadow-md', dims, className)} aria-label="Face-down card" />
    );
  return (
    <div
      className={cn('relative flex flex-col justify-between rounded-lg bg-white p-1 font-bold shadow-md', dims, RED.has(card.suit) ? 'text-rose-600' : 'text-slate-900', className)}
      aria-label={`${rankLabel(card.rank)} of ${card.suit}`}
    >
      <span className="leading-none">{rankLabel(card.rank)}</span>
      <span className="self-center text-[1.6em] leading-none">{card.suit}</span>
      <span className="rotate-180 self-end leading-none">{rankLabel(card.rank)}</span>
    </div>
  );
}

/** Keyboard state for real-time games (ignores keys typed into inputs). */
export function useKeys(keys: string[]) {
  const pressed = useRef(new Set<string>());
  const [, force] = useState(0);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea')) return;
      if (keys.includes(e.key)) {
        e.preventDefault();
        if (!pressed.current.has(e.key)) {
          pressed.current.add(e.key);
          force((n) => n + 1);
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (pressed.current.delete(e.key)) force((n) => n + 1);
    };
    const blur = () => {
      pressed.current.clear();
      force((n) => n + 1);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [keys.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  return pressed;
}

/** Virtual joystick. Calls onChange with a vector in [-1, 1]². */
export function Joystick({ onChange, size = 132, label = 'Move' }: { onChange: (x: number, y: number) => void; size?: number; label?: string }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);
  const update = (clientX: number, clientY: number) => {
    const r = base.current!.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let x = (clientX - cx) / (r.width / 2);
    let y = (clientY - cy) / (r.height / 2);
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    setKnob({ x, y });
    onChange(x, y);
  };
  const end = () => {
    active.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };
  return (
    <div
      ref={base}
      role="slider"
      aria-label={label}
      aria-valuenow={0}
      className="relative shrink-0 touch-none select-none rounded-full border border-white/15 bg-white/[0.06] shadow-inner"
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        active.current = e.pointerId;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => active.current === e.pointerId && update(e.clientX, e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span
        className="pointer-events-none absolute left-1/2 top-1/2 size-[42%] rounded-full bg-gradient-to-br from-violet-400 to-indigo-600 shadow-lg"
        style={{ transform: `translate(calc(-50% + ${knob.x * size * 0.3}px), calc(-50% + ${knob.y * size * 0.3}px))` }}
      />
    </div>
  );
}

/** A button that reports press/release (for fire, gas, steering…). */
export function HoldButton({
  children,
  onChange,
  className,
  label,
}: {
  children: ReactNode;
  onChange: (down: boolean) => void;
  className?: string;
  label: string;
}) {
  const [down, setDown] = useState(false);
  const set = (v: boolean) => {
    setDown(v);
    onChange(v);
  };
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'grid touch-none select-none place-items-center rounded-2xl border font-display text-sm font-bold transition',
        down ? 'scale-95 border-white/40 bg-white/20' : 'border-white/15 bg-white/[0.07]',
        className,
      )}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onPointerLeave={() => down && set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/** Swipe detection on an element: calls onSwipe with a direction. */
export function useSwipe(onSwipe: (dir: 'up' | 'down' | 'left' | 'right') => void, threshold = 24) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      start.current = { x: e.clientX, y: e.clientY };
    },
    onPointerUp: (e: React.PointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
      onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    },
  };
}
