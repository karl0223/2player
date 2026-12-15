import { Anchor, RotateCw, Shuffle, Target, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BS_SIZE,
  FLEET,
  randomFleet,
  shipCells,
  validateFleetPartial,
  type BattleshipBoardView,
  type BattleshipView,
  type Orientation,
  type PlacedShip,
  type ShipId,
} from '@shared/game-rules';
import { Button } from '../components/Button';
import { cn } from '../utils/cn';
import type { BoardProps } from './types';

const COLS = 'ABCDEFGHIJ';
const key = (r: number, c: number) => `${r},${c}`;

interface GridProps {
  ships?: PlacedShip[] | null;
  sunk?: PlacedShip[];
  shots?: BattleshipBoardView['shots'];
  preview?: { cells: Set<string>; valid: boolean } | null;
  clickable?: (r: number, c: number) => boolean;
  onCell?: (r: number, c: number) => void;
  onHover?: (cell: { r: number; c: number } | null) => void;
  variant: 'own' | 'enemy';
  lastShot?: { row: number; col: number } | null;
  label: string;
}

function Grid({ ships, sunk = [], shots = [], preview, clickable, onCell, onHover, variant, lastShot, label }: GridProps) {
  const shipAt = useMemo(() => {
    const m = new Map<string, ShipId>();
    for (const s of ships ?? []) for (const c of shipCells(s)) m.set(key(c.row, c.col), s.id);
    return m;
  }, [ships]);
  const sunkAt = useMemo(() => {
    const set = new Set<string>();
    for (const s of sunk) for (const c of shipCells(s)) set.add(key(c.row, c.col));
    return set;
  }, [sunk]);
  const shotAt = useMemo(() => new Map(shots.map((s) => [key(s.row, s.col), s])), [shots]);

  return (
    <div className="w-full" onMouseLeave={() => onHover?.(null)}>
      <div className="grid grid-cols-[1.1rem_repeat(10,minmax(0,1fr))] gap-[3px] text-[10px] text-slate-500 sm:grid-cols-[1.4rem_repeat(10,minmax(0,1fr))]">
        <span />
        {COLS.split('').map((l) => (
          <span key={l} className="text-center">{l}</span>
        ))}
        {Array.from({ length: BS_SIZE }, (_, r) => (
          <div key={r} className="contents">
            <span className="grid place-items-center">{r + 1}</span>
            {Array.from({ length: BS_SIZE }, (_, c) => {
              const k = key(r, c);
              const ship = shipAt.get(k);
              const shot = shotAt.get(k);
              const isSunk = sunkAt.has(k);
              const can = clickable?.(r, c) ?? false;
              const inPreview = preview?.cells.has(k);
              const isLast = lastShot?.row === r && lastShot?.col === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={!can}
                  onClick={() => onCell?.(r, c)}
                  onMouseEnter={() => onHover?.({ r, c })}
                  aria-label={`${label} ${COLS[c]}${r + 1}${shot ? (shot.hit ? ' hit' : ' miss') : ''}`}
                  className={cn(
                    'relative aspect-square min-h-0 min-w-0 rounded-[3px] transition sm:rounded-[5px]',
                    variant === 'enemy' ? 'bg-cyan-950/70' : 'bg-blue-950/70',
                    ship && !isSunk && 'bg-slate-400/70',
                    isSunk && 'bg-rose-900/80',
                    inPreview && (preview!.valid ? 'bg-emerald-400/50' : 'bg-rose-500/50'),
                    can && 'hover:bg-cyan-400/30',
                    isLast && 'ring-2 ring-amber-300',
                  )}
                >
                  {shot && (shot.hit ? (
                    <span className={cn('absolute inset-[22%] rounded-full bg-gradient-to-br from-amber-300 to-rose-600 shadow-[0_0_10px_rgba(244,63,94,0.8)]', isLast && 'animate-pop')} />
                  ) : (
                    <span className={cn('absolute inset-[36%] rounded-full bg-slate-300/60', isLast && 'animate-pop')} />
                  ))}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function FleetStatus({ board, title }: { board: BattleshipBoardView; title: string }) {
  const sunk = new Set(board.sunkShips.map((s) => s.id));
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      <span className="sr-only">{title}</span>
      {FLEET.map((f) => (
        <span key={f.id} className={cn('chip px-2 py-0.5', sunk.has(f.id) && 'border-rose-400/30 bg-rose-500/10 text-rose-300 line-through')}>
          {f.name} ({f.length})
        </span>
      ))}
    </div>
  );
}

function Placement({ onDeploy, canAct }: { onDeploy: (ships: PlacedShip[]) => void; canAct: boolean }) {
  const [ships, setShips] = useState<PlacedShip[]>([]);
  const [selected, setSelected] = useState<ShipId | null>(FLEET[0].id);
  const [orientation, setOrientation] = useState<Orientation>('h');
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') setOrientation((o) => (o === 'h' ? 'v' : 'h'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const preview = useMemo(() => {
    if (!selected || !hover) return null;
    const candidate: PlacedShip = { id: selected, row: hover.r, col: hover.c, orientation };
    const cells = new Set(shipCells(candidate).map((c) => key(c.row, c.col)));
    return { cells, valid: validateFleetPartial([...ships.filter((s) => s.id !== selected), candidate]) };
  }, [selected, hover, orientation, ships]);

  const place = (r: number, c: number) => {
    const existing = ships.find((s) => shipCells(s).some((cell) => cell.row === r && cell.col === c));
    const next = selected ? [...ships.filter((s) => s.id !== selected), { id: selected, row: r, col: c, orientation }] : null;
    if (next && validateFleetPartial(next)) {
      setShips(next);
      const remaining = FLEET.find((f) => !next.some((s) => s.id === f.id));
      setSelected(remaining?.id ?? null);
      return;
    }
    if (existing) {
      // Pick a placed ship back up to move it.
      setShips(ships.filter((s) => s.id !== existing.id));
      setSelected(existing.id);
      setOrientation(existing.orientation);
    }
  };

  const complete = ships.length === FLEET.length;

  return (
    <div className="mx-auto grid w-full max-w-[880px] gap-5 md:grid-cols-[1fr_260px]">
      <div className="glass p-3 sm:p-4">
        <Grid
          label="Your waters"
          variant="own"
          ships={ships}
          preview={preview}
          clickable={() => canAct}
          onCell={place}
          onHover={setHover}
        />
      </div>
      <div className="space-y-3">
        <div className="glass p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Anchor className="size-4 text-cyan-300" /> Your fleet</h3>
          <p className="mt-1 text-xs text-slate-500">Pick a ship, then tap the grid. Tap a placed ship to move it. Press R to rotate.</p>
          <div className="mt-3 space-y-1.5">
            {FLEET.map((f) => {
              const placed = ships.some((s) => s.id === f.id);
              return (
                <button
                  key={f.id}
                  onClick={() => {
                    setShips(ships.filter((s) => s.id !== f.id));
                    setSelected(f.id);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition',
                    selected === f.id ? 'border-cyan-400/60 bg-cyan-500/10' : 'border-white/5 bg-white/[0.03] hover:border-white/15',
                  )}
                >
                  <span className={cn(placed && 'text-slate-500')}>{f.name}</span>
                  <span className="flex gap-0.5">
                    {Array.from({ length: f.length }, (_, i) => (
                      <span key={i} className={cn('size-2.5 rounded-sm', placed ? 'bg-emerald-400/70' : 'bg-slate-400/60')} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => setOrientation((o) => (o === 'h' ? 'v' : 'h'))} icon={<RotateCw className="size-4" />} title="Rotate (R)">
              {orientation === 'h' ? 'Horiz.' : 'Vert.'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setShips(randomFleet());
                setSelected(null);
              }}
              icon={<Shuffle className="size-4" />}
            >
              Random
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setShips([]);
                setSelected(FLEET[0].id);
              }}
              icon={<Trash2 className="size-4" />}
            >
              Clear
            </Button>
          </div>
        </div>
        <Button size="lg" className="w-full" disabled={!complete || !canAct} onClick={() => onDeploy(ships)} icon={<Anchor className="size-5" />}>
          Deploy fleet
        </Button>
      </div>
    </div>
  );
}

export function BattleshipBoard({ view, me, names, canAct, onMove }: BoardProps<BattleshipView>) {
  const opp = me === 0 ? 1 : 0;
  const mine = view.boards[me];
  const theirs = view.boards[opp];

  if (view.phase === 'placement' && !mine.placed) {
    return <Placement canAct={canAct} onDeploy={(ships) => onMove({ type: 'place', ships })} />;
  }

  const myTurn = canAct && view.phase === 'battle' && view.turn === me;
  const fired = new Set(theirs.shots.map((s) => key(s.row, s.col)));
  const lastAtThem = view.lastShot?.by === me ? view.lastShot : null;
  const lastAtMe = view.lastShot?.by === opp ? view.lastShot : null;

  return (
    <div className="mx-auto grid w-full max-w-[920px] gap-4 md:grid-cols-2">
      <div className={cn('glass p-3 sm:p-4', myTurn && 'border-cyan-400/50 shadow-lg shadow-cyan-900/30')}>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Target className="size-4 text-rose-300" /> Enemy waters <span className="font-normal text-slate-500">· {names[opp]}</span>
        </h3>
        {view.phase === 'placement' ? (
          <div className="grid aspect-square place-items-center rounded-xl bg-cyan-950/40 text-center text-sm text-slate-400">
            <div>
              <Anchor className="mx-auto mb-2 size-8 animate-float text-cyan-300" />
              {theirs.placed ? 'Enemy fleet deployed.' : `${names[opp]} is positioning their ships…`}
            </div>
          </div>
        ) : (
          <Grid
            label="Enemy waters"
            variant="enemy"
            ships={theirs.ships}
            sunk={theirs.sunkShips}
            shots={theirs.shots}
            clickable={(r, c) => myTurn && !fired.has(key(r, c))}
            onCell={(r, c) => onMove({ type: 'fire', row: r, col: c })}
            lastShot={lastAtThem}
          />
        )}
        <FleetStatus board={theirs} title="Enemy fleet" />
        {lastAtThem ? (
          <p className={cn('mt-2 min-h-4 text-xs font-semibold', lastAtThem.hit ? 'text-rose-300' : 'text-slate-400')}>
            Your last shot at {COLS[lastAtThem.col]}{lastAtThem.row + 1}: {lastAtThem.sunk ? `sunk their ${FLEET.find((f) => f.id === lastAtThem.sunk)?.name}!` : lastAtThem.hit ? 'Hit!' : 'Miss'}
          </p>
        ) : (
          <p className="mt-2 min-h-4 text-xs text-slate-500">{myTurn ? 'Tap a square to fire.' : '\u00a0'}</p>
        )}
      </div>
      <div className="glass p-3 sm:p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Anchor className="size-4 text-cyan-300" /> Your fleet
        </h3>
        <Grid label="Your waters" variant="own" ships={mine.ships} sunk={mine.sunkShips} shots={mine.shots} lastShot={lastAtMe} />
        <FleetStatus board={mine} title="Your fleet" />
        {lastAtMe ? (
          <p className={cn('mt-2 min-h-4 text-xs font-semibold', lastAtMe.hit ? 'text-rose-300' : 'text-slate-400')}>
            {names[opp]} fired at {COLS[lastAtMe.col]}{lastAtMe.row + 1}: {lastAtMe.sunk ? `your ${FLEET.find((f) => f.id === lastAtMe.sunk)?.name} sank!` : lastAtMe.hit ? 'Hit!' : 'Miss'}
          </p>
        ) : (
          <p className="mt-2 min-h-4 text-xs">{'\u00a0'}</p>
        )}
      </div>
    </div>
  );
}
