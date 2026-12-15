import type { useRoom } from '../../hooks/useRoom';

export type RoomActions = ReturnType<typeof useRoom>['actions'];
