import type { GameType, PresenceCounts } from '../../../shared/types';

/**
 * Counting rules
 * --------------
 * • A "player" is one browser, identified by a random id it keeps in localStorage. All its tabs
 *   share that id, so opening the site in five tabs still counts once.
 * • A browser is online while at least one of its sockets is connected AND has sent a heartbeat in
 *   the last `ttlMs`. Closed tabs drop out at once (socket disconnect); frozen/sleeping ones drop out
 *   when their heartbeats stop.
 * • Per-game counts are unique browsers whose active tab is viewing (mode screen) or playing that game.
 *   A browser with two tabs on the same game counts once for it.
 * • Sockets that never identify themselves are not counted, and one IP address can contribute at most
 *   `maxClientsPerIp` browsers, so scripted id-spamming can't inflate the numbers.
 */
export interface PresenceOptions {
  ttlMs?: number;
  maxClientsPerIp?: number;
  now?: () => number;
}

interface SocketPresence {
  clientId: string;
  ip: string;
  game: GameType | null;
  lastBeat: number;
}

export class PresenceError extends Error {}

export class PresenceTracker {
  private readonly sockets = new Map<string, SocketPresence>();
  private readonly ttlMs: number;
  private readonly maxClientsPerIp: number;
  private readonly now: () => number;

  constructor(opts: PresenceOptions = {}) {
    this.ttlMs = opts.ttlMs ?? 75_000;
    this.maxClientsPerIp = opts.maxClientsPerIp ?? 12;
    this.now = opts.now ?? Date.now;
  }

  /** Register a socket as belonging to `clientId`. */
  hello(socketId: string, clientId: string, ip: string) {
    const existing = this.sockets.get(socketId);
    if (existing && existing.clientId === clientId) {
      existing.lastBeat = this.now();
      return;
    }
    const clientsOnIp = new Set<string>();
    for (const [id, s] of this.sockets) if (s.ip === ip && id !== socketId) clientsOnIp.add(s.clientId);
    if (!clientsOnIp.has(clientId) && clientsOnIp.size >= this.maxClientsPerIp) {
      throw new PresenceError('Too many players from this network.');
    }
    this.sockets.set(socketId, { clientId, ip, game: existing?.game ?? null, lastBeat: this.now() });
  }

  /** Heartbeat; also records the game the tab is on. Returns false for unknown sockets. */
  beat(socketId: string, game: GameType | null): boolean {
    const s = this.sockets.get(socketId);
    if (!s) return false;
    s.lastBeat = this.now();
    s.game = game;
    return true;
  }

  remove(socketId: string) {
    this.sockets.delete(socketId);
  }

  clientOf(socketId: string): string | undefined {
    return this.sockets.get(socketId)?.clientId;
  }

  /** All connected sockets of one browser (active or not). */
  socketsOf(clientId: string): string[] {
    const out: string[] = [];
    for (const [id, s] of this.sockets) if (s.clientId === clientId) out.push(id);
    return out;
  }

  /** Drop sockets whose heartbeats stopped long ago (their transport usually closes first). */
  sweep() {
    const cutoff = this.now() - this.ttlMs * 4;
    for (const [id, s] of this.sockets) if (s.lastBeat < cutoff) this.sockets.delete(id);
  }

  counts(): Omit<PresenceCounts, 'searching'> {
    const cutoff = this.now() - this.ttlMs;
    const online = new Set<string>();
    const perGame = new Map<GameType, Set<string>>();
    for (const s of this.sockets.values()) {
      if (s.lastBeat < cutoff) continue;
      online.add(s.clientId);
      if (s.game) {
        let set = perGame.get(s.game);
        if (!set) perGame.set(s.game, (set = new Set()));
        set.add(s.clientId);
      }
    }
    const games: Partial<Record<GameType, number>> = {};
    for (const [g, set] of perGame) games[g] = set.size;
    return { online: online.size, games };
  }
}
