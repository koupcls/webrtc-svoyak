import { watch } from 'vue'
import { useRoomStore } from '@/stores/room'
import type { PeerDirectory } from '../host/ports'

export function createRoomPeerDirectory(): PeerDirectory {
  const roomStore = useRoomStore()
  return {
    list: () =>
      Object.entries(roomStore.peers).map(([id, peer]) => ({
        id,
        nick: peer.user?.nick ?? '',
        online: peer.isOnline,
        banned: peer.banned,
        roles: peer.roles,
      })),
    subscribe: (listener) => watch(() => roomStore.peers, listener, { deep: true }),
  }
}
