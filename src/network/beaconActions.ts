import type { Room } from 'trystero'

export interface ResolvePayload {
  fullRoomId: string
}

export interface RejectPayload {
  reason: string
}

export function useBeaconActions(beaconRoom: Room) {
  return {
    resolveAction: beaconRoom.makeAction<ResolvePayload>('resolve'),
    rejectAction: beaconRoom.makeAction<RejectPayload>('reject'),
  }
}
