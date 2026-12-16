import crypto from 'node:crypto';
import path from 'node:path';
import { logger } from './utils/logger';

const env = process.env;
const nodeEnv = env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';

function resolveSecret(): string {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) return env.SESSION_SECRET;
  if (isProd) {
    logger.warn(
      'SESSION_SECRET is missing or shorter than 16 characters. Using a random secret: players will NOT be able to reconnect after a server restart. Set SESSION_SECRET in your environment.',
    );
    return crypto.randomBytes(32).toString('hex');
  }
  return 'duoplay-development-secret-change-me';
}

const origins = new Set(
  (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);
// Render injects the public URL of the service.
if (env.RENDER_EXTERNAL_URL) origins.add(env.RENDER_EXTERNAL_URL.replace(/\/$/, ''));
if (!isProd) {
  origins.add('http://localhost:5173');
  origins.add('http://127.0.0.1:5173');
}

export const config = {
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: Number(env.PORT ?? 3000),
  host: env.HOST ?? '0.0.0.0',
  databaseUrl: env.DATABASE_URL || undefined,
  sessionSecret: resolveSecret(),
  roomTtlMs: Number(env.ROOM_TTL_HOURS ?? 24) * 60 * 60 * 1000,
  cleanupIntervalMs: Number(env.CLEANUP_INTERVAL_MINUTES ?? 10) * 60 * 1000,
  corsOrigins: [...origins],
  clientDist: path.resolve(process.cwd(), env.CLIENT_DIST ?? 'dist/client'),
  /** Max rooms a single IP may create per 10 minutes. */
  roomCreateLimit: Number(env.ROOM_CREATE_LIMIT ?? 30),
  /** How long a random-matchmaking search lasts before giving up. */
  matchmakingTimeoutMs: Number(env.MATCHMAKING_TIMEOUT_MINUTES ?? 5) * 60 * 1000,
  /** Time matched players have to press Ready on the Match Found screen. */
  matchReadyMs: Number(env.MATCH_READY_SECONDS ?? 30) * 1000,
  /** A matched player who disconnects before the match starts gets this long to come back. */
  matchDisconnectGraceMs: Number(env.MATCH_DISCONNECT_GRACE_SECONDS ?? 8) * 1000,
  /** A browser without a heartbeat for this long stops counting as online. */
  presenceTtlMs: Number(env.PRESENCE_TTL_SECONDS ?? 75) * 1000,
  /** How often live counts are pushed (only when they changed). */
  presenceBroadcastMs: Number(env.PRESENCE_BROADCAST_MS ?? 1000),
};

export type Config = typeof config;
