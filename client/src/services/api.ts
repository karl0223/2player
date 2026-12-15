import type { RoomInfo } from '@shared/types';

export type RoomInfoResult = { status: 'ok'; info: RoomInfo } | { status: 'not-found' } | { status: 'error'; message: string };

export async function fetchRoomInfo(code: string): Promise<RoomInfoResult> {
  try {
    const res = await fetch(`/api/rooms/${encodeURIComponent(code)}`, { headers: { Accept: 'application/json' } });
    if (res.status === 404 || res.status === 400) return { status: 'not-found' };
    if (!res.ok) return { status: 'error', message: `Server responded with ${res.status}` };
    return { status: 'ok', info: (await res.json()) as RoomInfo };
  } catch {
    return { status: 'error', message: 'Could not reach the server.' };
  }
}
