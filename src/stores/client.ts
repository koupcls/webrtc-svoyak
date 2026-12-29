import { defineStore } from 'pinia'
import { shallowRef, toRaw, triggerRef } from 'vue'
import { ClientController } from '@/game/client/clientController'
import { createClientTransport } from '@/game/infra/trysteroTransport'
import type { RoleRoom } from '@/types/types'
import { useAppStore } from './app'

/** Player and screen facade for the UI. */
export const useClientStore = defineStore('client', () => {
  const client = shallowRef<ClientController | null>(null)

  function open() {
    const app = useAppStore()
    const adminId = app.roomId.split('~')[1]
    if (!app.room || !adminId) throw new Error('Нет подключения к комнате')
    close()
    const transport = createClientTransport(toRaw(app.room) as RoleRoom, adminId)
    client.value = new ClientController(transport, () => triggerRef(client))
    client.value.open()
  }

  function close() {
    client.value?.close()
    client.value = null
  }

  return { client, open, close }
})
