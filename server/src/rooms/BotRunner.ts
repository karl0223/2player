import { getGameAI } from '../../../shared/ai';
import type { AiContext } from '../../../shared/ai';
import type { MatchRecord } from '../../../shared/types';
import { logger } from '../utils/logger';
import { RoomError, type RoomManager } from './RoomManager';
import type { RoomRecord } from './types';

export interface BotEvents {
  /** A bot move was applied (broadcast it like a human move). */
  moved(room: RoomRecord, turnChanged: boolean, finished: MatchRecord | null): void;
  /** Thinking state changed (refresh the room so the indicator updates). */
  thinking(room: RoomRecord): void;
  /** The bot wants to say something in chat. */
  say(room: RoomRecord, text: string): void;
}

/** Max time any single AI decision may take on the server (keeps the event loop responsive). */
const DECISION_BUDGET_MS = 600;

/**
 * Drives the computer opponent in single-player rooms. The AI only ever receives
 * `rooms.liveView(room, seat)` – the same filtered view a human in that seat gets.
 */
export class BotRunner {
  private readonly timers = new Map<string, { timer: NodeJS.Timeout; at: number }>();

  constructor(
    private readonly rooms: RoomManager,
    private readonly events: BotEvents,
    private readonly random: () => number = Math.random,
  ) {}

  private ctx(room: RoomRecord): AiContext<unknown> {
    room.aiMemory ??= {};
    return {
      view: this.rooms.liveView(room, room.ai!.seat),
      me: room.ai!.seat,
      difficulty: room.ai!.difficulty,
      random: this.random,
      memory: room.aiMemory,
      deadline: performance.now() + DECISION_BUDGET_MS,
    };
  }

  private setThinking(room: RoomRecord, value: boolean) {
    if (!!room.aiThinking === value) return;
    room.aiThinking = value;
    this.events.thinking(room);
  }

  cancel(room: RoomRecord) {
    const t = this.timers.get(room.id);
    if (t) clearTimeout(t.timer);
    this.timers.delete(room.id);
    room.aiThinking = false;
  }

  /** Call after every state change in an AI room: remember what's visible, comment, and queue the next action. */
  plan(room: RoomRecord) {
    if (!room.ai) return;
    const ai = getGameAI(room.gameType);
    if (room.status !== 'playing' || !room.game || room.game.finished) {
      this.cancel(room);
      return;
    }
    const ctx = this.ctx(room);
    ai.observe?.(ctx);
    const prev = (room.aiMemory!.__lastView ?? null) as unknown;
    const line = ai.comment?.(ctx, prev);
    room.aiMemory!.__lastView = ctx.view;
    if (line) this.events.say(room, line);
    if (ai.control) return; // real-time: driven every frame by control()
    const delay = ai.delay(ctx);
    const pending = this.timers.get(room.id);
    if (delay === null) {
      if (pending) this.cancel(room);
      this.setThinking(room, false);
      return;
    }
    const at = Date.now() + delay;
    if (pending && pending.at <= at) return; // keep the earlier plan
    if (pending) clearTimeout(pending.timer);
    const timer = setTimeout(() => this.fire(room.code), delay);
    timer.unref?.();
    this.timers.set(room.id, { timer, at });
    this.setThinking(room, true);
  }

  private fire(code: string) {
    const room = this.rooms.get(code);
    if (!room?.ai) return;
    this.timers.delete(room.id);
    room.aiThinking = false;
    if (room.status !== 'playing' || !room.game || room.game.finished) return this.events.thinking(room);
    try {
      const move = getGameAI(room.gameType).choose(this.ctx(room));
      if (move !== null) {
        // Same validation pipeline as a human move – the AI cannot make an illegal move.
        const { turnChanged, finished } = this.rooms.move(room, room.ai.seat, move);
        this.events.moved(room, turnChanged, finished);
      }
    } catch (err) {
      if (!(err instanceof RoomError)) logger.error('AI move failed', { room: code, game: room.gameType, err: err instanceof Error ? err.stack : String(err) });
      else logger.warn('AI move rejected', { room: code, game: room.gameType, err: err.message });
    }
    this.plan(room);
    if (!this.timers.has(room.id)) this.events.thinking(room);
  }

  /** Real-time games: compute this frame's controls for the AI seat. */
  control(room: RoomRecord, dtMs: number) {
    if (!room.ai) return;
    const ai = getGameAI(room.gameType);
    if (!ai.control) return;
    try {
      const input = ai.control(this.ctx(room), dtMs);
      if (input) this.rooms.input(room, room.ai.seat, input);
    } catch (err) {
      logger.error('AI control failed', { room: room.code, err: String(err) });
    }
  }

  stop() {
    for (const t of this.timers.values()) clearTimeout(t.timer);
    this.timers.clear();
  }
}
