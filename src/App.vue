<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LAST_ROOM_KEY, useAppStore } from '@/stores/app'
import { useClientStore } from '@/stores/client'
import { useHostStore } from '@/stores/host'
import { useRoomStore } from '@/stores/room'
import { offlineAvatars } from './ui/composables/avatars'
import { gameFiles } from './ui/composables/files'
import { attempt, toast } from './ui/composables/toast'
import { useReconnect } from './ui/composables/reconnect'
import EditorView from './ui/views/EditorView.vue'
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

const route = useRoute()
const router = useRouter()
const reconnect = useReconnect()
onMounted(reconnect)

/** What is on now, shown in the address bar. */
const page = computed(() =>
  (mode.value === 'admin' ? host.view?.stage?.type : client.client?.state?.stage?.type) ?? 'lobby',
)

watch([mode, () => app.roomId, page, () => route.name], ([next, roomId, current, name]) => {
  if (next === 'home' || !roomId) return
  localStorage.setItem(LAST_ROOM_KEY, roomId)
  if (name !== 'editor') void router.replace({ name: 'room', params: { roomId, page: current } })
})
watch(mode, (next, previous) => {
  // Left the room: the address must not lead back into it.
  if (next === 'home' && previous !== 'home' && route.name === 'room') void router.replace({ name: 'home' })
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
    <EditorView v-if="route.name === 'editor'" />
    <AdminView v-else-if="mode === 'admin'" />
    <ScreenView v-else-if="mode === 'screen'" />
    <PlayerView v-else-if="mode === 'player'" />
    <HomeView v-else />
  </Transition>
  <Transition name="toast"><p v-if="toast" class="toast" role="status">{{ toast }}</p></Transition>
</template>
