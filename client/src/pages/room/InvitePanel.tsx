import { Check, Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { GAME_META } from '@shared/constants';
import type { GameType } from '@shared/types';
import { Button } from '../../components/Button';
import { useToast } from '../../contexts/ToastContext';
import { inviteUrl } from '../../utils/room';

export function InvitePanel({ code, gameType, compact }: { code: string; gameType: GameType; compact?: boolean }) {
  const url = inviteUrl(code);
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for non-secure contexts.
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    toast('Invitation link copied!', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    try {
      await navigator.share({
        title: 'DuoPlay invitation',
        text: `Play ${GAME_META[gameType].name} with me on DuoPlay!`,
        url,
      });
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div>
      {!compact && <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Your invitation link</p>}
      <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-ink-950/70 p-1.5 pl-4">
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-200" title={url}>
          {url.replace(/^https?:\/\//, '')}
        </span>
        <Button size="sm" onClick={copy} icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {canShare && (
        <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={share} icon={<Share2 className="size-4" />}>
          Share invitation
        </Button>
      )}
    </div>
  );
}
