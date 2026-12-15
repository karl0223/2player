import { MessageCircle, SendHorizontal, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { CHAT_MESSAGE_MAX, CHAT_QUICK_REPLIES, PLAYER_COLORS } from '@shared/constants';
import type { ChatMessage, PlayerIndex } from '@shared/types';
import { cn } from '../utils/cn';

interface ChatProps {
  messages: ChatMessage[];
  me: PlayerIndex | null;
  onSend: (text: string) => Promise<unknown>;
  disabled?: boolean;
  /** Height class for the message list. */
  listClassName?: string;
  autoFocus?: boolean;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Message list + quick replies + input. Used inline (desktop, waiting room) and inside the phone sheet. */
export function ChatBox({ messages, me, onSend, disabled, listClassName = 'h-64', autoFocus }: ChatProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);

  // Keep the newest message in view.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || sending) return;
    setSending(true);
    const res = await onSend(trimmed);
    setSending(false);
    if (res) setText('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(text);
  };

  return (
    <div className="flex flex-col">
      <ol ref={listRef} className={cn('space-y-1.5 overflow-y-auto overscroll-contain pr-1', listClassName)} aria-live="polite" aria-label="Chat messages">
        {messages.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No messages yet – say hi 👋</li>}
        {messages.map((m, i) => {
          const mine = m.player === me;
          const grouped = i > 0 && messages[i - 1].player === m.player;
          return (
            <li key={m.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start', grouped ? 'mt-0.5' : 'mt-2')}>
              {!grouped && (
                <span className="mb-0.5 px-1 text-[10px] font-semibold" style={{ color: PLAYER_COLORS[m.player] }}>
                  {mine ? 'You' : m.name} · <span className="font-normal text-slate-500">{time(m.sentAt)}</span>
                </span>
              )}
              <span
                className={cn(
                  'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm leading-snug',
                  mine ? 'rounded-br-md bg-gradient-to-br from-violet-500 to-indigo-500 text-white' : 'rounded-bl-md bg-white/[0.08] text-slate-100',
                )}
              >
                {m.text}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {CHAT_QUICK_REPLIES.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled || sending}
            onClick={() => void send(q)}
            className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-xs text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            {q}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-1.5 flex gap-2">
        <input
          className="input h-11 min-w-0 py-2 text-base sm:text-sm"
          placeholder={disabled ? 'Chat unavailable' : 'Type a message…'}
          value={text}
          maxLength={CHAT_MESSAGE_MAX}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          autoFocus={autoFocus}
          enterKeyHint="send"
          aria-label="Chat message"
        />
        <button
          type="submit"
          disabled={disabled || sending || !text.trim()}
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 text-white transition disabled:opacity-40"
          aria-label="Send message"
        >
          <SendHorizontal className="size-5" />
        </button>
      </form>
    </div>
  );
}

/** Desktop / inline card. */
export function ChatCard(props: ChatProps & { className?: string }) {
  return (
    <div className={cn('glass p-3 sm:p-4', props.className)}>
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-300">
        <MessageCircle className="size-4" /> Chat
      </h3>
      <ChatBox {...props} />
    </div>
  );
}

/** Phone: floating button with an unread badge that opens a bottom sheet. */
export function ChatFab(props: ChatProps & { opponentName: string; placement?: 'bottom' | 'header' }) {
  const top = props.placement === 'header';
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(props.messages.length);
  const unread = open ? 0 : props.messages.slice(seen).filter((m) => m.player !== props.me).length;
  const last = props.messages.at(-1);
  const [peek, setPeek] = useState<ChatMessage | null>(null);

  useEffect(() => {
    if (open) setSeen(props.messages.length);
  }, [open, props.messages.length]);

  // Briefly show incoming messages above the button.
  useEffect(() => {
    if (!last || open || last.player === props.me) return;
    setPeek(last);
    const t = window.setTimeout(() => setPeek(null), 3500);
    return () => window.clearTimeout(t);
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {peek && !open && (
        <button
          onClick={() => setOpen(true)}
          className={`fixed right-4 z-40 max-w-[75vw] animate-fade-up truncate rounded-2xl ${top ? 'top-[calc(env(safe-area-inset-top)+3.75rem)] rounded-tr-md' : 'bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.25rem)] rounded-br-md'} border border-white/10 bg-ink-800/95 px-3 py-2 text-left text-sm shadow-xl backdrop-blur`}
        >
          <span className="font-semibold" style={{ color: PLAYER_COLORS[peek.player] }}>{peek.name}: </span>
          {peek.text}
        </button>
      )}
      <button
        onClick={() => setOpen(true)}
        className={`z-40 grid place-items-center ${top ? 'relative size-10 rounded-xl' : 'fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-3 size-14 rounded-full'} bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-xl shadow-violet-950/60 transition active:scale-95`}
        aria-label={unread ? `Open chat, ${unread} unread` : 'Open chat'}
      >
        <MessageCircle className={top ? 'size-5' : 'size-6'} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold leading-5 ring-2 ring-ink-900">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink-950/60 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chat"
            onClick={(e) => e.stopPropagation()}
            className="card w-full animate-fade-up rounded-b-none p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <div className="mb-1 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display font-bold">
                <MessageCircle className="size-4 text-violet-300" /> Chat with {props.opponentName}
              </h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5" aria-label="Close chat">
                <X className="size-5" />
              </button>
            </div>
            <ChatBox {...props} listClassName="h-[45dvh]" />
          </div>
        </div>
      )}
    </>
  );
}
