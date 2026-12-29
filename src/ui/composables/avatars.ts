import { ref } from 'vue'
import { useClientStore } from '@/stores/client'
import { useRoomStore } from '@/stores/room'

const KEY = 'offlineAvatars'

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Drawings the admin made for offline players. */
export const offlineAvatars = ref(load())

export function saveOfflineAvatar(id: string, data: string) {
  offlineAvatars.value = { ...offlineAvatars.value, [id]: data }
  localStorage.setItem(KEY, JSON.stringify(offlineAvatars.value))
}

export function avatarOf(id: string): string {
  return useRoomStore().peers[id]?.user?.avatar || offlineAvatars.value[id] || useClientStore().client?.avatars[id] || ''
}
