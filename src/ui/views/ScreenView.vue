<script setup lang="ts">
import QRCode from 'qrcode'
import { computed, ref, watch } from 'vue'
import { useClientStore } from '@/stores/client'
import { LOBBY_GAME } from '@/game/lobby/rocket'
import Avatar from '../components/Avatar.vue'
import FitBox from '../components/FitBox.vue'
import LobbyRocket from '../components/LobbyRocket.vue'
import SoundToggle from '../components/SoundToggle.vue'
import StageDisplay from '../components/StageDisplay.vue'
import { useSecondsLeft } from '../composables/deadline'
import { urlOf } from '../composables/files'
import { useGameSounds } from '../composables/gameSounds'
import { play } from '../composables/sound'
import { useDraw } from '../composables/draw'

const store = useClientStore()
const draw = useDraw(() => undefined, () => null)
const state = computed(() => store.client?.state ?? null)
const view = computed<any>(() => store.client?.stageView ?? null)
const seconds = useSecondsLeft(computed(() => store.client?.deadline ?? null))
const resolve = (src: string) => urlOf(store.client?.assets.get(src))
const qr = ref('')

useGameSounds({
  phase: () => state.value?.phase,
  stage: () => state.value?.stage?.id,
  seconds: () => seconds.value,
  view: () => view.value,
})
watch(() => state.value?.phase, (phase) => phase === 'lobby' && draw.reset())
watch(() => state.value?.participants.length, (next, previous) => {
  if (previous !== undefined && next! > previous) play('pop')
})

watch(() => state.value?.inviteLink, async (link) => {
  if (link) qr.value = await QRCode.toDataURL(link, { width: 320, margin: 1 })
}, { immediate: true })
</script>

<template>
  <main class="screen">
    <SoundToggle />
    <FitBox>
    <p v-if="!state" class="lead">Ждём ведущего…</p>
    <div v-else-if="state.phase === 'lobby' || state.phase === 'ready'" class="stage lobby">
      <div class="join card">
        <img v-if="qr" :src="qr" alt="QR-код комнаты" />
        <div>
          <p>Отсканируйте код или введите</p>
          <p class="code">{{ state.roomCode }}</p>
        </div>
      </div>
      <LobbyRocket v-if="LOBBY_GAME" :participants="state.participants" />
      <TransitionGroup v-else name="list" tag="div" class="crowd">
        <Avatar v-for="(p, i) in state.participants" :id="p.id" :key="p.id" :name="p.nick" :offline="!p.connected" :style="{ '--i': i }" />
      </TransitionGroup>
    </div>
    <p v-else-if="state.phase === 'countdown'" :key="seconds ?? 0" class="countdown">{{ seconds }}</p>
    <p v-else-if="state.phase === 'review'" class="lead">Подводим итоги…</p>
    <StageDisplay v-else-if="view" :game="state" :view="view" :resolve="resolve" :seconds="seconds" />
    </FitBox>
  </main>
</template>
