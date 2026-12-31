import { useRoute, useRouter } from 'vue-router'
import { LAST_ROOM_KEY, useAppStore } from '@/stores/app'
import { HOSTED_ROOM_KEY } from '@/stores/host'
import { useUserStore } from '@/stores/user'
import { gameFiles } from './files'
import { attempt } from './toast'

/** After a reload or a crash, goes back to the room that was not left on purpose. */
export function useReconnect() {
  const app = useAppStore()
  const user = useUserStore()
  const route = useRoute()
  const router = useRouter()

  return async function reconnect() {
    await router.isReady()
    // Invite links of the previous version used ?room=
    const url = new URL(window.location.href)
    const legacy = url.searchParams.get('room')
    if (legacy) {
      url.searchParams.delete('room')
      window.history.replaceState(window.history.state, '', url)
      await router.replace({ name: 'room', params: { roomId: legacy } })
    }
    await gameFiles.restore().catch((error) => console.error('Файлы игры не восстановлены', error))

    const fromLink = String(route.params.roomId ?? '')
    const target = legacy || fromLink || localStorage.getItem(LAST_ROOM_KEY)
    // Without a profile the home page asks for it first.
    if (!target || !user.nick || !user.avatar || app.room) return
    const hosted = localStorage.getItem(HOSTED_ROOM_KEY) === target
    await attempt(() => (hosted ? app.restoreRoom(target) : app.joinById(target)))
  }
}
