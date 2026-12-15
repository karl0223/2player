import { Bot, ChevronLeft, ChevronRight, Lightbulb, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GAME_META, TUTORIALS } from '@shared/constants';
import type { GameType } from '@shared/types';
import { cn } from '../utils/cn';
import { Button } from './Button';
import { GameIcon } from './GameIcon';
import { Modal } from './Modal';

/** Step-by-step "How to play" walkthrough for one game. */
export function TutorialModal({ game, open, onClose }: { game: GameType; open: boolean; onClose: () => void }) {
  const t = TUTORIALS[game];
  const meta = GAME_META[game];
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (open) setStep(0);
  }, [open, game]);
  const last = step === t.steps.length - 1;

  return (
    <Modal open={open} onClose={onClose} title={`How to play ${meta.name}`}>
      <div className="flex items-start gap-3 rounded-2xl bg-white/[0.04] p-3">
        <GameIcon type={game} size="sm" />
        <p className="flex items-start gap-1.5 text-sm text-slate-200">
          <Target className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <span>
            <span className="font-semibold">Goal:</span> {t.goal}
          </span>
        </p>
      </div>

      <ol className="mt-4 space-y-2" aria-label="Steps">
        {t.steps.map((s, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition',
                i === step ? 'border-violet-400/60 bg-violet-500/15 text-white' : i < step ? 'border-white/5 text-slate-400' : 'border-white/5 text-slate-500',
              )}
            >
              <span
                className={cn(
                  'grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold',
                  i <= step ? 'bg-gradient-to-br from-violet-500 to-indigo-500 text-white' : 'bg-white/10 text-slate-400',
                )}
              >
                {i + 1}
              </span>
              <span className="leading-relaxed">{s}</span>
            </button>
          </li>
        ))}
      </ol>

      {last && (t.tip || t.vsAi) && (
        <div className="mt-4 animate-fade-up space-y-2">
          {t.tip && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-400/10 p-3 text-sm text-amber-100">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-300" /> {t.tip}
            </p>
          )}
          {t.vsAi && (
            <p className="flex items-start gap-2 rounded-xl bg-sky-400/10 p-3 text-sm text-sky-100">
              <Bot className="mt-0.5 size-4 shrink-0 text-sky-300" /> {t.vsAi}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 grid grid-cols-[auto_1fr] gap-2">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)} icon={<ChevronLeft className="size-4" />} aria-label="Previous step" />
        {last ? (
          <Button onClick={onClose}>Got it – let’s play</Button>
        ) : (
          <Button onClick={() => setStep((s) => s + 1)} icon={<ChevronRight className="size-4" />}>
            Next step ({step + 1}/{t.steps.length})
          </Button>
        )}
      </div>
    </Modal>
  );
}
