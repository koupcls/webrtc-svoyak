<script setup lang="ts">
import { Rocket } from '@lucide/vue'
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { addFuel, progress, type Fuel, type PlayMessage } from '@/game/lobby/rocket'
import { useClientStore } from '@/stores/client'
import { play } from '../composables/sound'
import Avatar from './Avatar.vue'
import Confetti from './Confetti.vue'

const props = defineProps<{ participants: { id: string; nick: string; kind: string; connected: boolean }[] }>()
const store = useClientStore()

const fuel = ref<Fuel>({})
const flying = ref(false)
const launches = ref(0)
/** Alternates per player, so the hop animation restarts on every batch. */
const hops = reactive<Record<string, boolean>>({})
const lastSeen = new Map<string, number>()
const crew = computed(() => props.participants.filter((p) => p.kind === 'online' && p.connected))
const filled = computed(() => progress(fuel.value, crew.value.length))
let stop = () => {}
let timer: ReturnType<typeof setTimeout>

function receive(message: unknown, from: string) {
  const data = message as PlayMessage
  const now = Date.now()
  // Ignore strangers and floods: the screen stays smooth whatever a phone sends.
  if (flying.value || data?.type !== 'fuel' || !crew.value.some((p) => p.id === from) || now - (lastSeen.get(from) ?? 0) < 150) return
  lastSeen.set(from, now)
  fuel.value = addFuel(fuel.value, from, data.taps)
  hops[from] = !hops[from]
  if (filled.value >= 1) launch()
}

function launch() {
  flying.value = true
  launches.value++
  play('fanfare')
  store.client?.sendPlay({ type: 'launch' }, crew.value.map((p) => p.id))
  timer = setTimeout(() => {
    fuel.value = {}
    flying.value = false
  }, 4000)
}

onMounted(() => (stop = store.client?.onPlay(receive) ?? stop))
onUnmounted(() => {
  stop()
  clearTimeout(timer)
})
</script>

<template>
  <section class="rocket-field">
    <Confetti v-if="flying" />
    <div class="rocket-pad" :class="{ flying }" :style="{ '--fill': filled }">
      <Rocket class="rocket" :size="84" />
      <div class="fuel" role="progressbar" :aria-valuenow="Math.round(filled * 100)"><i /></div>
    </div>
    <p class="lead">{{ flying ? 'Полетели!' : crew.length ? 'Заправьте ракету все вместе: жмите кнопку на телефоне' : 'Ждём игроков' }}</p>
    <p v-if="launches" class="muted">Запусков: {{ launches }}</p>
    <TransitionGroup name="list" tag="div" class="crowd">
      <Avatar v-for="p in participants" :id="p.id" :key="p.id" :name="p.nick" :offline="!p.connected"
        :class="p.id in hops ? (hops[p.id] ? 'hop-a' : 'hop-b') : ''" />
    </TransitionGroup>
  </section>
</template>
