import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ArcadeState } from '@shared/game-rules';
import { useLiveRef } from '../live';

export interface DrawCtx {
  ctx: CanvasRenderingContext2D;
  /** Seconds since the last server frame (for light extrapolation). */
  since: number;
  time: number;
}

interface Props<V extends ArcadeState> {
  view: V;
  /** Field size in game units. */
  width: number;
  height: number;
  /** Rotate 180° so the local player's side is at the bottom. */
  flip?: boolean;
  draw: (g: V, d: DrawCtx) => void;
  /** Pointer position in field units (already un-flipped). */
  onPointer?: (x: number, y: number, phase: 'down' | 'move' | 'up') => void;
  /** Space reserved below/above the canvas (px) when fitting to the viewport. */
  reserve?: number;
  overlay?: ReactNode;
  pointerProps?: React.HTMLAttributes<HTMLDivElement>;
  /** Used to personalise banners such as “Round 1 to Player 2”. */
  names?: [string, string];
}

/** Responsive, DPR-aware canvas that redraws the newest server frame every animation frame. */
export function ArcadeCanvas<V extends ArcadeState>({ view, width, height, flip, draw, onPointer, reserve = 300, overlay, pointerProps, names }: Props<V>) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { ref, prevTime } = useLiveRef(view);
  const [cssW, setCssW] = useState(300);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  // Fit inside the available width and the viewport height.
  useEffect(() => {
    const el = wrap.current!;
    const fit = () => {
      const maxW = el.parentElement?.clientWidth ?? el.clientWidth;
      const maxH = Math.max(220, window.innerHeight - reserve);
      setCssW(Math.floor(Math.min(maxW, (maxH * width) / height)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (el.parentElement) ro.observe(el.parentElement);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [width, height, reserve]);

  const cssH = (cssW * height) / width;

  useEffect(() => {
    let raf = 0;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const loop = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(cssW * dpr)) {
        c.width = Math.round(cssW * dpr);
        c.height = Math.round(cssH * dpr);
      }
      const scale = (cssW * dpr) / width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (flip) {
        ctx.translate(width, height);
        ctx.scale(-1, -1);
      }
      drawRef.current(ref.current, { ctx, since: (performance.now() - prevTime.current) / 1000, time: performance.now() / 1000 });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cssW, cssH, width, height, flip, ref, prevTime]);

  const toField = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * width;
    let y = ((e.clientY - r.top) / r.height) * height;
    if (flip) {
      x = width - x;
      y = height - y;
    }
    return [x, y] as const;
  };

  const g = view;
  return (
    <div ref={wrap} className="relative mx-auto touch-none select-none" style={{ width: cssW, height: cssH }} {...pointerProps}>
      <canvas
        ref={canvas}
        className="block rounded-2xl shadow-2xl shadow-black/50"
        style={{ width: cssW, height: cssH }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          onPointer?.(...toField(e), 'down');
          pointerProps?.onPointerDown?.(e as never);
        }}
        onPointerMove={(e) => (e.buttons || e.pointerType === 'touch') && onPointer?.(...toField(e), 'move')}
        onPointerUp={(e) => {
          onPointer?.(...toField(e), 'up');
          pointerProps?.onPointerUp?.(e as never);
        }}
      />
      {(g.countdownMs > 0 || g.banner) && !g.finished && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="rounded-2xl bg-ink-950/70 px-5 py-3 text-center backdrop-blur-sm">
            {g.banner && <p className="font-display text-lg font-bold text-white">{names ? g.banner.replace(/Player ([12])/g, (_, n) => names[Number(n) - 1]) : g.banner}</p>}
            {g.countdownMs > 0 && <p className="font-display text-4xl font-black text-gradient">{Math.ceil(g.countdownMs / 1000)}</p>}
          </div>
        </div>
      )}
      {overlay}
    </div>
  );
}

/** Sends the latest control state at most every 40 ms, and re-sends periodically (inputs are volatile). */
export function useInputSender(onInput: (input: unknown) => void, enabled: boolean) {
  const latest = useRef<unknown>(null);
  const lastSent = useRef<{ json: string; at: number }>({ json: '', at: 0 });
  const send = useRef(onInput);
  send.current = onInput;
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => {
      if (latest.current === null) return;
      const json = JSON.stringify(latest.current);
      const now = performance.now();
      if (json !== lastSent.current.json || now - lastSent.current.at > 300) {
        lastSent.current = { json, at: now };
        send.current(latest.current);
      }
    }, 40);
    return () => window.clearInterval(id);
  }, [enabled]);
  return (input: unknown) => {
    latest.current = input;
  };
}

/* ------------------------------ Drawing helpers ------------------------------ */
export const COLORS = { p1: '#a78bfa', p2: '#38bdf8', p1d: '#6d28d9', p2d: '#0369a1', field: '#0b1230', line: 'rgba(255,255,255,0.18)' };
export const pc = (p: number) => (p === 0 ? COLORS.p1 : COLORS.p2);

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function glowCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, glow = 6) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
