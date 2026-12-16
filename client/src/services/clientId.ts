const KEY = 'duoplay:client-id';

/**
 * Anonymous id for this browser, shared by all its tabs. Used only so live player counts
 * count each browser once – it is not a login and carries no personal data.
 */
export function getClientId(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[0-9a-f-]{36}$/i.test(saved)) return saved;
    const id = newUuid();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    // Storage blocked (private mode): one id per page load.
    return (sessionId ??= newUuid());
  }
}
let sessionId: string | undefined;

function newUuid(): string {
  const c: Crypto = globalThis.crypto;
  // randomUUID needs a secure context (HTTPS or localhost); fall back for plain-HTTP LAN testing.
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
