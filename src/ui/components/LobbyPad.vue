<script setup lang="ts">
import { Rocket } from '@lucide/vue'
import { onMounted, onUnmounted, ref } from 'vue'
import { MAX_BATCH, TAPS_PER_PLAYER, type PlayMessage } from '@/game/lobby/rocket'
import { useClientStore } from '@/stores/client'
import { play } from '../composables/sound'

const props = defineProps<{ screens: string[] }>()
const store = useClientStore()

const taps = ref(0)
const launched = ref(false)
let pending = 0
let stop = () => {}
let flush: ReturnType<typeof setInterval>

function tap() {
  taps.value++
  pending++
  launched.value = false
  navigator.vibrate?.(15)
  play('pop')
}

onMounted(() => {
  // Taps are sent in small packets, at most four times a second.
  flush = setInterval(() => {
    if (!pending) return
    store.client?.sendPlay({ type: 'fuel', taps: Math.min(pending, MAX_BATCH) }, props.screens)
    pending = 0
  }, 250)
  stop = store.client?.onPlay((message, from) => {
    if ((message as PlayMessage)?.type !== 'launch' || !props.screens.includes(from)) return
    taps.value = pending = 0
    launched.value = true
    navigator.vibrate?.([100, 60, 200])
  }) ?? stop
})
onUnmounted(() => {
  clearInterval(flush)
  stop()
})
</script>

<template>
  <section class="pad">
    <h2>{{ launched ? 'Взлетела! Заправим ещё?' : 'Заправьте ракету' }}</h2>
    <button type="button" class="buzzer" @pointerdown.prevent="tap" @keydown.enter="tap" @keydown.space.prevent="tap">
      <Rocket :size="72" />
    </button>
    <div class="fuel"><i :style="{ width: `${Math.min(100, (taps / TAPS_PER_PLAYER) * 100)}%` }" /></div>
    <p class="muted">{{ taps >= TAPS_PER_PLAYER ? 'Ваша доля есть, помогайте остальным' : 'Ракета взлетит, когда постараются все' }}</p>
  </section>
</template>
