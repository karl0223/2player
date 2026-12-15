import { useEffect, useRef } from 'react';
import { BRICK, brickRect, HOCKEY, PONG, type AirHockeyState, type BrickBreakerState, type PongState } from '@shared/game-rules';
import { Hint, useKeys } from '../ui';
import type { BoardProps } from '../types';
import { ArcadeCanvas, COLORS, glowCircle, pc, roundRect, useInputSender } from './ArcadeCanvas';

/** Keyboard ← → nudges a target x; returns a function to call each frame. */
function useKeyboardX(flip: boolean, width: number, initial: number, onChange: (x: number) => void, speed = 70) {
  const keys = useKeys(['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D']);
  const x = useRef(initial);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      const k = keys.current;
      let dir = (k.has('ArrowRight') || k.has('d') || k.has('D') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') || k.has('A') ? 1 : 0);
      if (flip) dir = -dir;
      if (dir) {
        x.current = Math.max(0, Math.min(width, x.current + dir * speed * dt));
        onChange(x.current);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [flip, width]); // eslint-disable-line react-hooks/exhaustive-deps
  return x;
}

export function PongBoard({ view, me, names, canAct, onInput }: BoardProps<PongState>) {
  const flip = me === 1;
  const send = useInputSender(onInput, canAct);
  const kx = useKeyboardX(flip, PONG.W, view.paddles[me], (x) => send({ x }));
  return (
    <div className="mx-auto w-full">
      <ArcadeCanvas
        view={view}
        names={names}
        width={PONG.W}
        height={PONG.H}
        flip={flip}
        onPointer={(x) => {
          kx.current = x;
          send({ x });
        }}
        draw={(g, { ctx }) => {
          ctx.fillStyle = COLORS.field;
          ctx.fillRect(0, 0, PONG.W, PONG.H);
          ctx.setLineDash([2, 2]);
          ctx.strokeStyle = COLORS.line;
          ctx.lineWidth = 0.4;
          ctx.beginPath();
          ctx.moveTo(0, PONG.H / 2);
          ctx.lineTo(PONG.W, PONG.H / 2);
          ctx.stroke();
          ctx.setLineDash([]);
          for (const p of [0, 1]) {
            ctx.fillStyle = pc(p);
            roundRect(ctx, g.paddles[p] - PONG.PADDLE_W / 2, PONG.Y[p] - PONG.PADDLE_H / 2, PONG.PADDLE_W, PONG.PADDLE_H, 1);
            ctx.fill();
          }
          glowCircle(ctx, g.ball.x, g.ball.y, PONG.BALL_R, '#f8fafc', 4);
        }}
      />
      <Hint className="mt-2">Drag anywhere on the court (or use ← →) to move your paddle at the bottom.</Hint>
    </div>
  );
}

export function AirHockeyBoard({ view, me, names, canAct, onInput }: BoardProps<AirHockeyState>) {
  const flip = me === 1;
  const send = useInputSender(onInput, canAct);
  const keys = useKeys(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd']);
  const target = useRef({ x: view.mallets[me].x, y: view.mallets[me].y });
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      const k = keys.current;
      let dx = (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0);
      let dy = (k.has('ArrowDown') || k.has('s') ? 1 : 0) - (k.has('ArrowUp') || k.has('w') ? 1 : 0);
      if (flip) {
        dx = -dx;
        dy = -dy;
      }
      if (dx || dy) {
        target.current = { x: target.current.x + dx * 90 * dt, y: target.current.y + dy * 90 * dt };
        send(target.current);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [flip]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mx-auto w-full">
      <ArcadeCanvas
        view={view}
        names={names}
        width={HOCKEY.W}
        height={HOCKEY.H}
        flip={flip}
        onPointer={(x, y) => {
          target.current = { x, y };
          send({ x, y });
        }}
        draw={(g, { ctx }) => {
          ctx.fillStyle = '#0c1a3a';
          ctx.fillRect(0, 0, HOCKEY.W, HOCKEY.H);
          ctx.strokeStyle = 'rgba(56,189,248,0.35)';
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(0, HOCKEY.H / 2);
          ctx.lineTo(HOCKEY.W, HOCKEY.H / 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(HOCKEY.W / 2, HOCKEY.H / 2, 9, 0, Math.PI * 2);
          ctx.stroke();
          // Goals: top is Player 1's target, bottom Player 2's.
          for (const [y, p] of [[0, 1], [HOCKEY.H, 0]] as const) {
            ctx.fillStyle = pc(p);
            ctx.globalAlpha = 0.6;
            ctx.fillRect(HOCKEY.W / 2 - HOCKEY.GOAL_W / 2, y === 0 ? 0 : y - 1.2, HOCKEY.GOAL_W, 1.2);
            ctx.globalAlpha = 1;
          }
          for (const p of [0, 1]) {
            const m = g.mallets[p];
            glowCircle(ctx, m.x, m.y, HOCKEY.MALLET_R, pc(p), 8);
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath();
            ctx.arc(m.x, m.y, HOCKEY.MALLET_R * 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
          glowCircle(ctx, g.puck.x, g.puck.y, HOCKEY.PUCK_R, '#f8fafc', 6);
        }}
      />
      <Hint className="mt-2">Drag in your half to move your mallet (or arrow keys / WASD). Shoot at the top goal.</Hint>
    </div>
  );
}

export function BrickBreakerBoard({ view, me, names, canAct, onInput }: BoardProps<BrickBreakerState>) {
  const flip = me === 1;
  const send = useInputSender(onInput, canAct);
  const kx = useKeyboardX(flip, BRICK.W, view.paddles[me], (x) => send({ x }));
  const lives = (p: 0 | 1) => '♥'.repeat(Math.max(0, view.lives[p])) || '–';
  return (
    <div className="mx-auto w-full">
      <div className="mb-2 flex justify-between px-1 text-sm">
        <span className="font-semibold" style={{ color: pc(me) }}>You {lives(me)}</span>
        <span className="font-semibold" style={{ color: pc(me === 0 ? 1 : 0) }}>Rival {lives(me === 0 ? 1 : 0)}</span>
      </div>
      <ArcadeCanvas
        view={view}
        names={names}
        width={BRICK.W}
        height={BRICK.H}
        flip={flip}
        reserve={330}
        onPointer={(x) => {
          kx.current = x;
          send({ x });
        }}
        draw={(g, { ctx }) => {
          ctx.fillStyle = COLORS.field;
          ctx.fillRect(0, 0, BRICK.W, BRICK.H);
          g.bricks.forEach((alive, i) => {
            if (!alive) return;
            const r = brickRect(i);
            const row = Math.floor(i / BRICK.COLS);
            ctx.fillStyle = `hsl(${20 + row * 45}, 85%, 60%)`;
            roundRect(ctx, r.x, r.y, r.w, r.h, 0.6);
            ctx.fill();
          });
          for (const p of [0, 1]) {
            ctx.fillStyle = pc(p);
            roundRect(ctx, g.paddles[p] - BRICK.PADDLE_W / 2, BRICK.Y[p] - BRICK.PADDLE_H / 2, BRICK.PADDLE_W, BRICK.PADDLE_H, 1);
            ctx.fill();
            glowCircle(ctx, g.balls[p].x, g.balls[p].y, BRICK.BALL_R, pc(p), 6);
          }
        }}
      />
      <Hint className="mt-2">Drag (or ← →) to move. Your ball is your colour – every brick it breaks is your point.</Hint>
    </div>
  );
}
