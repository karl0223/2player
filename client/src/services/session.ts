import type { SessionInfo } from '@shared/types';

/**
 * Guest identity storage. Only the opaque session token per room is kept in the browser –
 * all game state is authoritative on the server.
 */
const SESSION_KEY = (code: string) => `duoplay:session:${code}`;
const NAME_KEY = 'duoplay:name';

export function saveSession(s: SessionInfo) {
  try {
    localStorage.setItem(SESSION_KEY(s.roomCode), JSON.stringify(s));
  } catch {
    /* storage unavailable (private mode) – reconnection after refresh won't work, play still does */
  }
}

export function getSession(code: string): SessionInfo | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY(code));
    if (!raw) return null;
    const s = JSON.parse(raw) as SessionInfo;
    return s && typeof s.token === 'string' && s.roomCode === code ? s : null;
  } catch {
    return null;
  }
}

export function clearSession(code: string) {
  try {
    localStorage.removeItem(SESSION_KEY(code));
  } catch {
    /* ignore */
  }
}

export function getSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}
