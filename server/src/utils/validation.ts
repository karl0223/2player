import { z } from 'zod';
import { AI_DIFFICULTIES, GAME_TYPES } from '../../../shared/types';
import { CHAT_MESSAGE_MAX, PLAYER_NAME_MAX, ROOM_CODE_PATTERN } from '../../../shared/constants';
import { sanitizeChat, sanitizeName } from './sanitize';

export const roomCodeSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(z.string().regex(ROOM_CODE_PATTERN, 'Invalid room code'));

export const nameSchema = z
  .string()
  .max(PLAYER_NAME_MAX * 4)
  .transform(sanitizeName)
  .pipe(z.string().min(1, 'Please enter a name').max(PLAYER_NAME_MAX));

export const gameTypeSchema = z.enum(GAME_TYPES);

export const optionsSchema = z
  .object({
    bestOf: z.union([z.literal(3), z.literal(5), z.literal(10)]).optional(),
    size: z.enum(['small', 'medium', 'large']).optional(),
  })
  .strict()
  .default({});

const tokenSchema = z.string().min(20).max(128).regex(/^[A-Za-z0-9_-]+$/);

export const schemas = {
  createRoom: z
    .object({
      name: nameSchema,
      gameType: gameTypeSchema,
      options: optionsSchema,
      mode: z.enum(['pvp', 'ai']).default('pvp'),
      difficulty: z.enum(AI_DIFFICULTIES).optional(),
    })
    .strict(),
  difficulty: z.object({ roomCode: roomCodeSchema, difficulty: z.enum(AI_DIFFICULTIES) }).strict(),
  presenceHello: z.object({ clientId: z.string().uuid('Invalid client id.') }).strict(),
  presenceHeartbeat: z.object({ game: gameTypeSchema.nullable() }).strict(),
  findMatch: z.object({ gameType: gameTypeSchema, name: nameSchema }).strict(),
  empty: z.object({}).strict(),
  joinRoom: z.object({ roomCode: roomCodeSchema, name: nameSchema.optional(), token: tokenSchema.optional() }).strict(),
  ready: z.object({ roomCode: roomCodeSchema, ready: z.boolean() }).strict(),
  move: z
    .object({ roomCode: roomCodeSchema, move: z.unknown(), version: z.number().int().nonnegative().optional() })
    .strict(),
  roomOnly: z.object({ roomCode: roomCodeSchema }).strict(),
  changeGame: z.object({ roomCode: roomCodeSchema, gameType: gameTypeSchema, options: optionsSchema }).strict(),
  rename: z.object({ roomCode: roomCodeSchema, name: nameSchema }).strict(),
  input: z.object({ roomCode: roomCodeSchema, input: z.unknown() }).strict(),
  chat: z
    .object({
      roomCode: roomCodeSchema,
      text: z
        .string()
        .max(CHAT_MESSAGE_MAX, `Messages can be at most ${CHAT_MESSAGE_MAX} characters.`)
        .transform(sanitizeChat)
        .pipe(z.string().min(1, 'Message is empty.').max(CHAT_MESSAGE_MAX)),
    })
    .strict(),
};

/** Keep only allowed option keys for a given game. */
export function normalizeOptions(gameType: string, options: { bestOf?: 3 | 5 | 10; size?: 'small' | 'medium' | 'large' }) {
  if (gameType === 'rock-paper-scissors' || gameType === 'rpsls') return { bestOf: options.bestOf ?? 3 };
  if (gameType === 'dots-and-boxes' || gameType === 'sos') return { size: options.size ?? 'medium' };
  return {};
}
