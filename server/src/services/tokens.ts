import crypto from 'node:crypto';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../../../shared/constants';

/** 256-bit random guest session token (URL-safe). Only its HMAC is stored server-side. */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function tokenMatches(token: string, expectedHash: string, secret: string): boolean {
  const a = Buffer.from(hashToken(token, secret), 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Cryptographically random room code from an unambiguous alphabet (31^6 ≈ 887M combinations). */
export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)];
  return code;
}

export const newId = () => crypto.randomUUID();
