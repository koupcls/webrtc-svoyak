<script setup lang="ts">
import { computed, watch } from 'vue'
import { useAppStore } from '@/stores/app'
import { useClientStore } from '@/stores/client'
import { useHostStore } from '@/stores/host'
import { useRoomStore } from '@/stores/room'
import { offlineAvatars } from './ui/composables/avatars'
import { gameFiles } from './ui/composables/files'
import { attempt, toast } from './ui/composables/toast'
import AdminView from './ui/views/AdminView.vue'
import HomeView from './ui/views/HomeView.vue'
import PlayerView from './ui/views/PlayerView.vue'
import ScreenView from './ui/views/ScreenView.vue'

const app = useAppStore()
const room = useRoomStore()
const host = useHostStore()
const client = useClientStore()

const me = computed(() => (app.room ? room.peers[app.userId] : undefined))
const mode = computed(() => {
  if (!me.value) return 'home'
  if (room.isAdmin) return 'admin'
  return me.value.roles.includes('screen') ? 'screen' : 'player'
})

let connectedRoom = ''
watch([mode, () => app.roomId], ([next, roomId]) => {
  if (next === 'home') {
    host.detach()
    client.close()
    connectedRoom = ''
  } else if (connectedRoom !== roomId) {
    connectedRoom = roomId
    attempt(async () => {
      if (next !== 'admin') return client.open()
      await host.open(gameFiles.source)
      host.host().setAvatars(offlineAvatars.value)
    })
  }
})
</script>

<template>
  <Transition name="swap" mode="out-in">
    <AdminView v-if="mode === 'admin'" />
    <ScreenView v-else-if="mode === 'screen'" />
    <PlayerView v-else-if="mode === 'player'" />
    <HomeView v-else />
  </Transition>
  <Transition name="toast"><p v-if="toast" class="toast" role="status">{{ toast }}</p></Transition>
</template>
