import type { GameType } from '../../../shared/types';
import { RoomError } from '../rooms/RoomManager';

export interface Ticket {
  clientId: string;
  socketId: string;
  name: string;
  gameType: GameType;
  joinedAt: number;
  expiresAt: number;
}

/**
 * One FIFO queue per game. All operations are synchronous, so two simultaneous requests are
 * processed one after the other on Node's single thread: a ticket is removed from its queue in the
 * same step that pairs it, which makes duplicate matches impossible.
 */
export class Matchmaker {
  private readonly queues = new Map<GameType, Ticket[]>();
  private readonly byClient = new Map<string, Ticket>();

  constructor(
    private readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Add a search. Returns the opponent's ticket if someone was already waiting (first come, first served). */
  enqueue(input: Omit<Ticket, 'joinedAt' | 'expiresAt'> & Partial<Pick<Ticket, 'joinedAt'>>): { ticket: Ticket; opponent: Ticket | null } {
    if (this.byClient.has(input.clientId)) throw new RoomError('ALREADY_SEARCHING', 'You are already searching for an opponent.');
    const now = this.now();
    const ticket: Ticket = { ...input, joinedAt: input.joinedAt ?? now, expiresAt: now + this.timeoutMs };
    const queue = this.queue(ticket.gameType);
    const i = queue.findIndex((t) => t.clientId !== ticket.clientId);
    if (i >= 0) {
      const [opponent] = queue.splice(i, 1);
      this.byClient.delete(opponent.clientId);
      return { ticket, opponent };
    }
    // Keep queue ordered by original join time (re-queued players keep their place).
    const at = queue.findIndex((t) => t.joinedAt > ticket.joinedAt);
    queue.splice(at < 0 ? queue.length : at, 0, ticket);
    this.byClient.set(ticket.clientId, ticket);
    return { ticket, opponent: null };
  }

  isSearching(clientId: string) {
    return this.byClient.has(clientId);
  }

  cancelClient(clientId: string): Ticket | null {
    const t = this.byClient.get(clientId);
    if (!t) return null;
    this.drop(t);
    return t;
  }

  /** A socket went away: drop its search. */
  cancelSocket(socketId: string): Ticket | null {
    for (const t of this.byClient.values()) {
      if (t.socketId === socketId) {
        this.drop(t);
        return t;
      }
    }
    return null;
  }

  /** Remove and return searches past their timeout. */
  expire(): Ticket[] {
    const now = this.now();
    const out = [...this.byClient.values()].filter((t) => t.expiresAt <= now);
    out.forEach((t) => this.drop(t));
    return out;
  }

  counts(): Partial<Record<GameType, number>> {
    const out: Partial<Record<GameType, number>> = {};
    for (const [g, q] of this.queues) if (q.length) out[g] = q.length;
    return out;
  }

  private queue(g: GameType) {
    let q = this.queues.get(g);
    if (!q) this.queues.set(g, (q = []));
    return q;
  }

  private drop(t: Ticket) {
    this.byClient.delete(t.clientId);
    const q = this.queue(t.gameType);
    const i = q.indexOf(t);
    if (i >= 0) q.splice(i, 1);
  }
}
