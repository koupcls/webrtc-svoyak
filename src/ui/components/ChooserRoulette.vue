<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { play } from '../composables/sound'
import Avatar from './Avatar.vue'

/** Draws the first chooser: a highlight runs over the players and slows down on the winner. */
const props = defineProps<{ candidates: string[]; winner: string; participants: { id: string; nick: string }[] }>()
const emit = defineEmits<{ done: [] }>()

const current = ref(0)
const settled = ref(false)
let timer: ReturnType<typeof setTimeout>

const nick = (id: string) => props.participants.find((p) => p.id === id)?.nick

onMounted(() => {
  const count = props.candidates.length
  const target = Math.max(0, props.candidates.indexOf(props.winner))
  const steps = count > 1 ? count * Math.ceil(18 / count) + target : 0
  let step = 0
  const next = () => {
    current.value = step % count
    play('tick')
    if (step++ < steps) timer = setTimeout(next, 60 + 320 * (step / (steps + 1)) ** 3)
    else {
      settled.value = true
      play('go')
      timer = setTimeout(() => emit('done'), 1400)
    }
  }
  next()
})
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div class="card roulette" :class="{ settled }">
    <h2>{{ settled ? `Начинает ${nick(winner)}` : 'Кто начнёт?' }}</h2>
    <ul>
      <li v-for="(id, i) in candidates" :key="id" :class="{ lit: i === current }">
        <Avatar :id="id" :name="nick(id)" />
      </li>
    </ul>
  </div>
</template>
