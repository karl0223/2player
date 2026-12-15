import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Crosshair, Footprints, Swords, Zap } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  ARENA,
  RACE,
  SNAKE,
  TANK,
  TANK_WALLS,
  TRACK,
  raceProgress,
  type BattleArenaState,
  type RacingState,
  type SnakeDir,
  type SnakeDuelState,
  type TankBattleState,
} from '@shared/game-rules';
import { HoldButton, Hint, Joystick, useKeys, useSwipe } from '../ui';
import type { BoardProps } from '../types';
import { ArcadeCanvas, COLORS, glowCircle, pc, roundRect, useInputSender } from './ArcadeCanvas';

/* ---------------------------------- Snake ---------------------------------- */
export function SnakeDuelBoard({ view, me, names, canAct, onInput }: BoardProps<SnakeDuelState>) {
  const turn = (dir: SnakeDir) => canAct && onInput({ dir });
  const swipe = useSwipe(turn, 18);
  const keys = useKeys(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd']);
  useEffect(() => {
    const map: Record<string, SnakeDir> = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
    const onKey = (e: KeyboardEvent) => map[e.key] && turn(map[e.key]);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  void keys;
  const N = SNAKE.SIZE;
  const pad = (dir: SnakeDir, Icon: typeof ChevronUp, cls: string) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        turn(dir);
      }}
      className={`grid size-14 place-items-center rounded-2xl border border-white/15 bg-white/[0.07] active:scale-95 active:bg-white/20 ${cls}`}
      aria-label={`Turn ${dir}`}
    >
      <Icon className="size-7" />
    </button>
  );
  return (
    <div className="mx-auto w-full">
      <p className="mb-2 text-center text-sm text-slate-400">
        You are the <b style={{ color: pc(me) }}>{me === 0 ? 'purple' : 'blue'}</b> snake · Round {view.round}
      </p>
      <ArcadeCanvas
        view={view}
        names={names}
        width={N}
        height={N}
        reserve={420}
        pointerProps={swipe}
        draw={(g, { ctx }) => {
          ctx.fillStyle = COLORS.field;
          ctx.fillRect(0, 0, N, N);
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          for (let x = 0; x < N; x++) for (let y = (x % 2); y < N; y += 2) ctx.fillRect(x, y, 1, 1);
          for (const [fx, fy] of g.foods) glowCircle(ctx, fx + 0.5, fy + 0.5, 0.36, '#fb7185', 4);
          g.snakes.forEach((sn, p) => {
            sn.body.forEach(([x, y], k) => {
              ctx.globalAlpha = sn.alive ? 1 - Math.min(0.5, k * 0.02) : 0.35;
              ctx.fillStyle = k === 0 ? '#f8fafc' : pc(p);
              roundRect(ctx, x + 0.08, y + 0.08, 0.84, 0.84, 0.25);
              ctx.fill();
            });
            ctx.globalAlpha = 1;
          });
        }}
      />
      <div className="mx-auto mt-3 grid w-fit grid-cols-3 gap-2 sm:hidden">
        {pad('up', ChevronUp, 'col-start-2')}
        {pad('left', ChevronLeft, 'col-start-1 row-start-2')}
        {pad('down', ChevronDown, 'col-start-2 row-start-2')}
        {pad('right', ChevronRight, 'col-start-3 row-start-2')}
      </div>
      <Hint className="mt-2">Swipe on the board, use the pad, or arrow keys / WASD.</Hint>
    </div>
  );
}

/* ------------------------- Shared joystick + buttons ------------------------- */
function useJoystickInput<T extends Record<string, unknown>>(onInput: (i: unknown) => void, canAct: boolean, base: T, keyMap: { fire?: string[]; alt?: string[] }) {
  const send = useInputSender(onInput, canAct);
  const state = useRef({ mx: 0, my: 0, ...base });
  const stick = useRef({ x: 0, y: 0 });
  const keys = useKeys(['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ...(keyMap.fire ?? []), ...(keyMap.alt ?? [])]);
  const buttons = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const id = window.setInterval(() => {
      const k = keys.current;
      const kx = (k.has('d') || k.has('D') || k.has('ArrowRight') ? 1 : 0) - (k.has('a') || k.has('A') || k.has('ArrowLeft') ? 1 : 0);
      const ky = (k.has('s') || k.has('S') || k.has('ArrowDown') ? 1 : 0) - (k.has('w') || k.has('W') || k.has('ArrowUp') ? 1 : 0);
      const useKeysMove = kx !== 0 || ky !== 0;
      const m = Math.hypot(kx, ky) || 1;
      const next: Record<string, unknown> = { ...state.current, mx: useKeysMove ? kx / m : stick.current.x, my: useKeysMove ? ky / m : stick.current.y };
      for (const name of Object.keys(base)) {
        const keyList = name === Object.keys(base)[0] ? keyMap.fire ?? [] : keyMap.alt ?? [];
        next[name] = !!buttons.current[name] || keyList.some((key) => k.has(key));
      }
      state.current = next as typeof state.current;
      send(next);
    }, 30);
    return () => window.clearInterval(id);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    setStick: (x: number, y: number) => (stick.current = { x, y }),
    setButton: (name: string, down: boolean) => (buttons.current[name] = down),
  };
}

/* ---------------------------------- Tanks ---------------------------------- */
export function TankBattleBoard({ view, me, names, canAct, onInput }: BoardProps<TankBattleState>) {
  const ctl = useJoystickInput(onInput, canAct, { fire: false }, { fire: [' ', 'j', 'J'] });
  const hp = (p: 0 | 1) => '■'.repeat(Math.max(0, view.tanks[p].hp)) + '□'.repeat(TANK.HP - Math.max(0, view.tanks[p].hp));
  return (
    <div className="mx-auto w-full">
      <div className="mb-2 flex justify-between px-1 text-sm font-semibold">
        <span style={{ color: pc(me) }}>You {hp(me)}</span>
        <span className="text-slate-500">Round {view.round}</span>
        <span style={{ color: pc(me === 0 ? 1 : 0) }}>Rival {hp(me === 0 ? 1 : 0)}</span>
      </div>
      <ArcadeCanvas
        view={view}
        names={names}
        width={TANK.SIZE}
        height={TANK.SIZE}
        reserve={430}
        draw={(g, { ctx }) => {
          ctx.fillStyle = '#16210f';
          ctx.fillRect(0, 0, TANK.SIZE, TANK.SIZE);
          ctx.strokeStyle = 'rgba(255,255,255,0.04)';
          ctx.lineWidth = 0.3;
          for (let i = 10; i < 100; i += 10) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, 100);
            ctx.moveTo(0, i);
            ctx.lineTo(100, i);
            ctx.stroke();
          }
          ctx.fillStyle = '#57534e';
          for (const w of TANK_WALLS) {
            roundRect(ctx, w.x, w.y, w.w, w.h, 0.8);
            ctx.fill();
          }
          g.tanks.forEach((t, p) => {
            if (t.hp <= 0) ctx.globalAlpha = 0.3;
            ctx.save();
            ctx.translate(t.x, t.y);
            ctx.rotate(t.angle);
            ctx.fillStyle = p === 0 ? COLORS.p1d : COLORS.p2d;
            roundRect(ctx, -TANK.R, -TANK.R * 0.85, TANK.R * 2, TANK.R * 1.7, 1);
            ctx.fill();
            ctx.fillStyle = pc(p);
            ctx.beginPath();
            ctx.arc(0, 0, TANK.R * 0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(0, -0.55, TANK.R + 1.4, 1.1);
            ctx.restore();
            ctx.globalAlpha = 1;
          });
          for (const b of g.bullets) glowCircle(ctx, b.x, b.y, 0.8, b.owner === 0 ? '#e9d5ff' : '#bae6fd', 5);
        }}
      />
      <div className="mt-3 flex items-center justify-between gap-4 px-2">
        <Joystick onChange={ctl.setStick} label="Drive" />
        <HoldButton label="Fire" className="size-24 rounded-full text-base" onChange={(d) => ctl.setButton('fire', d)}>
          <span className="flex flex-col items-center gap-1"><Crosshair className="size-7" />FIRE</span>
        </HoldButton>
      </div>
      <Hint className="mt-2">Joystick or WASD / arrows to drive · Fire or Space to shoot. Shells bounce once.</Hint>
    </div>
  );
}

/* ---------------------------------- Arena ---------------------------------- */
export function BattleArenaBoard({ view, me, names, canAct, onInput }: BoardProps<BattleArenaState>) {
  const ctl = useJoystickInput(onInput, canAct, { attack: false, dash: false }, { fire: [' ', 'j', 'J'], alt: ['Shift', 'k', 'K'] });
  const bar = (p: 0 | 1) => (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full transition-all" style={{ width: `${view.fighters[p].hp}%`, background: pc(p) }} />
    </div>
  );
  return (
    <div className="mx-auto w-full">
      <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-1 text-xs font-semibold">
        <div>{bar(me)}<span style={{ color: pc(me) }}>You</span></div>
        <span className="text-slate-500">Round {view.round}</span>
        <div className="text-right">{bar(me === 0 ? 1 : 0)}<span style={{ color: pc(me === 0 ? 1 : 0) }}>Rival</span></div>
      </div>
      <ArcadeCanvas
        view={view}
        names={names}
        width={100}
        height={100}
        reserve={430}
        draw={(g, { ctx, time }) => {
          ctx.fillStyle = '#070b1d';
          ctx.fillRect(0, 0, 100, 100);
          const grad = ctx.createRadialGradient(ARENA.CX, ARENA.CY, 5, ARENA.CX, ARENA.CY, ARENA.RING);
          grad.addColorStop(0, '#3b1d5e');
          grad.addColorStop(1, '#1e1b4b');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ARENA.CX, ARENA.CY, ARENA.RING, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 0.8;
          ctx.stroke();
          if (g.heart) {
            ctx.font = '5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('❤️', g.heart.x, g.heart.y + Math.sin(time * 4) * 0.6);
          }
          g.fighters.forEach((f, p) => {
            if (f.swingMs > 0) {
              ctx.fillStyle = p === 0 ? 'rgba(167,139,250,0.35)' : 'rgba(56,189,248,0.35)';
              ctx.beginPath();
              ctx.moveTo(f.x, f.y);
              ctx.arc(f.x, f.y, ARENA.ATTACK_RANGE, f.facing - ARENA.ATTACK_ARC, f.facing + ARENA.ATTACK_ARC);
              ctx.closePath();
              ctx.fill();
            }
            glowCircle(ctx, f.x, f.y, ARENA.R, f.hitMs > 0 ? '#ffffff' : pc(p), f.dashMs > 0 ? 14 : 6);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(f.x, f.y);
            ctx.lineTo(f.x + Math.cos(f.facing) * ARENA.R, f.y + Math.sin(f.facing) * ARENA.R);
            ctx.stroke();
          });
        }}
      />
      <div className="mt-3 flex items-center justify-between gap-3 px-2">
        <Joystick onChange={ctl.setStick} label="Move" />
        <div className="grid grid-cols-2 gap-2">
          <HoldButton label="Dash" className="size-16 rounded-full" onChange={(d) => ctl.setButton('dash', d)}>
            <span className="flex flex-col items-center"><Zap className="size-5" />DASH</span>
          </HoldButton>
          <HoldButton label="Attack" className="size-20 rounded-full" onChange={(d) => ctl.setButton('attack', d)}>
            <span className="flex flex-col items-center"><Swords className="size-6" />HIT</span>
          </HoldButton>
        </div>
      </div>
      <Hint className="mt-2">Joystick / WASD to move · Hit (Space/J) · Dash (Shift/K). Knock them off the ring!</Hint>
    </div>
  );
}

/* ---------------------------------- Racing ---------------------------------- */
export function RacingBoard({ view, me, names, canAct, onInput }: BoardProps<RacingState>) {
  const send = useInputSender(onInput, canAct);
  const keys = useKeys(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd']);
  const btn = useRef({ left: false, right: false, gas: false, brake: false });
  useEffect(() => {
    const id = window.setInterval(() => {
      const k = keys.current;
      const b = btn.current;
      const steer = (k.has('ArrowRight') || k.has('d') || b.right ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') || b.left ? 1 : 0);
      const throttle = (k.has('ArrowUp') || k.has('w') || b.gas ? 1 : 0) - (k.has('ArrowDown') || k.has('s') || b.brake ? 1 : 0);
      send({ steer, throttle });
    }, 30);
    return () => window.clearInterval(id);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const ahead = raceProgress(view.cars[me]) >= raceProgress(view.cars[me === 0 ? 1 : 0]);
  const lapOf = (p: 0 | 1) => Math.min(RACE.LAPS, view.cars[p].lap + 1);
  return (
    <div className="mx-auto w-full">
      <div className="mb-2 flex justify-between px-1 text-sm font-semibold">
        <span style={{ color: pc(me) }}>Lap {lapOf(me)}/{RACE.LAPS} · {ahead ? '1st' : '2nd'}</span>
        <span style={{ color: pc(me === 0 ? 1 : 0) }}>Rival lap {lapOf(me === 0 ? 1 : 0)}</span>
      </div>
      <ArcadeCanvas
        view={view}
        names={names}
        width={RACE.W}
        height={RACE.H}
        reserve={400}
        draw={(g, { ctx }) => {
          ctx.fillStyle = '#14532d';
          ctx.fillRect(0, 0, RACE.W, RACE.H);
          const path = () => {
            ctx.beginPath();
            TRACK.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
            ctx.closePath();
          };
          ctx.lineJoin = 'round';
          path();
          ctx.strokeStyle = '#e5e7eb';
          ctx.lineWidth = RACE.WIDTH + 1.6;
          ctx.stroke();
          path();
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = RACE.WIDTH;
          ctx.stroke();
          path();
          ctx.setLineDash([2, 2.5]);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 0.4;
          ctx.stroke();
          ctx.setLineDash([]);
          // Start/finish line
          const a = TRACK[0];
          const b = TRACK[1];
          const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(a.x - Math.cos(ang) * RACE.WIDTH / 2, a.y - Math.sin(ang) * RACE.WIDTH / 2);
          ctx.lineTo(a.x + Math.cos(ang) * RACE.WIDTH / 2, a.y + Math.sin(ang) * RACE.WIDTH / 2);
          ctx.stroke();
          g.cars.forEach((c, p) => {
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.angle);
            ctx.shadowColor = pc(p);
            ctx.shadowBlur = p === me ? 6 : 2;
            ctx.fillStyle = pc(p);
            roundRect(ctx, -3, -1.6, 6, 3.2, 1);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0.4, -1.2, 1.4, 2.4);
            ctx.restore();
          });
        }}
      />
      <div className="mt-3 flex items-center justify-between gap-3 px-1">
        <div className="flex gap-2">
          <HoldButton label="Steer left" className="size-16" onChange={(d) => (btn.current.left = d)}><ChevronLeft className="size-8" /></HoldButton>
          <HoldButton label="Steer right" className="size-16" onChange={(d) => (btn.current.right = d)}><ChevronRight className="size-8" /></HoldButton>
        </div>
        <div className="flex gap-2">
          <HoldButton label="Brake" className="h-16 w-16 text-xs" onChange={(d) => (btn.current.brake = d)}>BRAKE</HoldButton>
          <HoldButton label="Gas" className="h-16 w-20 bg-emerald-500/20 text-xs" onChange={(d) => (btn.current.gas = d)}>
            <span className="flex flex-col items-center"><Footprints className="size-5" />GAS</span>
          </HoldButton>
        </div>
      </div>
      <Hint className="mt-2">Hold Gas and steer (or arrow keys / WASD). Stay on the tarmac – grass is slow.</Hint>
    </div>
  );
}
