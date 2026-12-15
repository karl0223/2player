import { ArrowRight, Crown } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { GAME_META, PLAYER_NAME_MAX } from '@shared/constants';
import type { RoomInfo } from '@shared/types';
import { Button } from '../../components/Button';
import { GameIcon } from '../../components/GameIcon';
import { getSavedName } from '../../services/session';

export function NameEntry({ info, onJoin }: { info: RoomInfo; onJoin: (name: string) => void }) {
  const [name, setName] = useState(getSavedName);
  const meta = GAME_META[info.gameType];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onJoin(name.trim());
  };
  return (
    <div className="mx-auto max-w-md pt-10 sm:pt-16">
      <form onSubmit={submit} className="card animate-fade-up overflow-hidden">
        <div className={`relative bg-gradient-to-br ${meta.accent} p-6 pb-8`}>
          <div className="absolute inset-0 bg-ink-950/40" />
          <div className="relative flex items-center gap-4">
            <GameIcon type={info.gameType} size="lg" className="bg-white/15 from-transparent to-transparent backdrop-blur" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/70">You’re invited to play</p>
              <h1 className="font-display text-2xl font-bold text-white">{meta.name}</h1>
              {info.hostName && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-white/80">
                  <Crown className="size-3.5 text-amber-200" /> Hosted by {info.hostName}
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="p-6">
          <p className="text-sm text-slate-400">{meta.description}</p>
          <label htmlFor="join-name" className="mt-5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your name
          </label>
          <input
            id="join-name"
            className="input mt-2"
            placeholder="e.g. Sam"
            maxLength={PLAYER_NAME_MAX}
            value={name}
            autoFocus
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-slate-500">You’ll join as Player 2 in room <span className="font-mono">{info.code}</span>.</p>
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={!name.trim()} icon={<ArrowRight className="size-5" />}>
            Join the match
          </Button>
        </div>
      </form>
    </div>
  );
}
