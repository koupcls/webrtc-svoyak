import { defineStore } from 'pinia'
import { shallowRef, toRaw } from 'vue'
import { HostController } from '@/game/host/hostController'
import type { AssetSource } from '@/game/host/ports'
import { indexedDbSnapshotStore } from '@/game/infra/indexedDbSnapshotStore'
import { createRoomPeerDirectory } from '@/game/infra/roomPeerDirectory'
import { createHostTransport } from '@/game/infra/trysteroTransport'
import type { GameView } from '@/game/protocol'
import { GameSession } from '@/game/session/session'
import { defaultRegistry } from '@/game/stages/registry'
import type { RoleRoom } from '@/types/types'
import { useAppStore } from './app'

export const HOSTED_ROOM_KEY = 'hostedRoomId'

/** Admin facade for the UI. */
export const useHostStore = defineStore('host', () => {
  const view = shallowRef<GameView | null>(null)
  let controller: HostController | null = null
  let opening: Promise<void> | null = null

  /** Concurrent callers share one opening, so only one controller ever exists. */
  function open(assets: AssetSource): Promise<void> {
    return (opening ??= start(assets).finally(() => (opening = null)))
  }

  async function start(assets: AssetSource) {
    const app = useAppStore()
    if (!app.room) throw new Error('Комната не создана')
    controller?.close()
    const saved = await indexedDbSnapshotStore.load(app.roomId)
    const session = new GameSession(defaultRegistry(), { now: () => Date.now() }, saved ?? undefined)
    controller = new HostController({
      session,
      assets,
      transport: createHostTransport(toRaw(app.room) as RoleRoom),
      peers: createRoomPeerDirectory(),
      snapshots: indexedDbSnapshotStore,
      room: { id: app.roomId, code: app.roomCode, inviteLink: app.inviteLink },
      onChange: () => (view.value = structuredClone(session.view({ kind: 'admin' }))),
    })
    controller.open()
    localStorage.setItem(HOSTED_ROOM_KEY, app.roomId)
  }

  function host(): HostController {
    if (!controller) throw new Error('Игра не открыта')
    return controller
  }

  /** Stop without forgetting the game (connection lost or page left). */
  function detach() {
    controller?.close()
    controller = null
    view.value = null
  }

  async function close() {
    detach()
    const roomId = localStorage.getItem(HOSTED_ROOM_KEY)
    localStorage.removeItem(HOSTED_ROOM_KEY)
    if (roomId) await indexedDbSnapshotStore.clear(roomId)
  }

  return { view, open, host, detach, close }
})
