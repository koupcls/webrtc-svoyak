<script setup lang="ts">
import { Check, X } from '@lucide/vue'
import Avatar from './Avatar.vue'

const props = defineProps<{
  guesses: { id: string; text: string; correct: boolean | null; points: number }[]
  participants: { id: string; nick: string }[]
  /** Admin: a tap on the mark changes it. */
  editable?: boolean
}>()
const emit = defineEmits<{ mark: [playerId: string, correct: boolean] }>()
const nick = (id: string) => props.participants.find((p) => p.id === id)?.nick ?? ''
</script>

<template>
  <TransitionGroup name="list" tag="ul" class="guess-list">
    <li v-for="(g, i) in guesses" :key="g.id" :class="{ right: g.correct === true, wrong: g.correct === false }" :style="{ '--i': i }">
      <Avatar :id="g.id" :letter="nick(g.id)" size="small" />
      <span class="guess-who">{{ nick(g.id) }}</span>
      <span class="guess-text">{{ g.text }}</span>
      <b v-if="g.points" class="gain">+{{ g.points }}</b>
      <template v-if="editable">
        <button type="button" class="btn icon" :class="{ good: g.correct }" title="Верно" aria-label="Верно" @click="emit('mark', g.id, true)"><Check :size="16" /></button>
        <button type="button" class="btn icon" :class="{ danger: !g.correct }" title="Неверно" aria-label="Неверно" @click="emit('mark', g.id, false)"><X :size="16" /></button>
      </template>
      <template v-else-if="g.correct !== null">
        <Check v-if="g.correct" :size="20" class="mark" aria-label="Верно" />
        <X v-else :size="20" class="mark" aria-label="Неверно" />
      </template>
    </li>
  </TransitionGroup>
</template>
