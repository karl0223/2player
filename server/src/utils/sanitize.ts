import { CHAT_MESSAGE_MAX, PLAYER_NAME_MAX } from '../../../shared/constants';

/**
 * Normalise a display name: strip control / zero-width / bidi-override characters,
 * collapse whitespace and clamp length. React escapes output, so this is defence in depth.
 */
export function sanitizeName(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PLAYER_NAME_MAX);
}

/** Chat text: same character filtering as names (keeps emoji), whitespace collapsed, length clamped. */
export function sanitizeChat(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_MESSAGE_MAX);
}
