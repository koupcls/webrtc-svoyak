import { defineStore } from 'pinia'
import { ref, shallowRef, toRaw, watch } from 'vue'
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
import { useRoomStore } from './room'

const SCREENS_KEY = 'screenIds'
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
    keepScreens()
    localStorage.setItem(HOSTED_ROOM_KEY, app.roomId)
  }

  /** Remembered so that a screen stays a screen after anyone reloads the page. */
  const screenIds = ref<string[]>(JSON.parse(localStorage.getItem(SCREENS_KEY) ?? '[]'))
  let stopScreens = () => {}

  function saveScreens(ids: string[]) {
    screenIds.value = ids
    localStorage.setItem(SCREENS_KEY, JSON.stringify(ids))
  }

  function keepScreens() {
    const room = useRoomStore()
    stopScreens()
    stopScreens = watch(() => room.peers, () => {
      for (const id of screenIds.value) {
        const peer = room.peers[id]
        if (peer?.isOnline && !peer.roles.includes('screen')) void room.grantRole(id, 'screen')
      }
    }, { deep: true, immediate: true })
  }

  async function setScreen(id: string, on: boolean) {
    const room = useRoomStore()
    saveScreens(on ? [...new Set([...screenIds.value, id])] : screenIds.value.filter((x) => x !== id))
    await (on ? room.grantRole(id, 'screen') : room.revokeRole(id, 'screen'))
  }

  function host(): HostController {
    if (!controller) throw new Error('Игра не открыта')
    return controller
  }

  /** Stop without forgetting the game (connection lost or page left). */
  function detach() {
    stopScreens()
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

  return { view, screenIds, setScreen, open, host, detach, close }
})
