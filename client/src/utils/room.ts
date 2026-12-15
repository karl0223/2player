import { ROOM_CODE_PATTERN } from '@shared/constants';

export const inviteUrl = (code: string) => `${window.location.origin}/room/${code}`;

/** Accepts a raw code or a full invitation link and returns a normalised room code, or null. */
export function parseRoomInput(input: string): string | null {
  const trimmed = input.trim();
  const match = trimmed.match(/room\/([A-Za-z0-9]{6})/);
  const code = (match ? match[1] : trimmed).toUpperCase();
  return ROOM_CODE_PATTERN.test(code) ? code : null;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => [...w][0]?.toUpperCase() ?? '')
    .join('') || '?';
