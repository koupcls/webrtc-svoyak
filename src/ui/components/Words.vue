<script setup lang="ts">
import { Ban, Sparkles, Users } from '@lucide/vue'
import { computed } from 'vue'
import type { ScoredWord } from '@/game/stages/associations/words'
import { useWordReveal } from '../composables/reveal'
import Avatar from './Avatar.vue'

const props = defineProps<{
  teams: { id: string; name: string; memberIds?: string[] }[]
  participants?: { id: string; nick: string }[]
  words: ScoredWord[]
  scores?: Record<string, number>
  gains?: Record<string, number>
  showGains?: boolean
}>()

const { painted, rank } = useWordReveal(() => props.words)
const icons = { zero: Ban, shared: Users, unique: Sparkles }
const nickOf = (id: string) => props.participants?.find((p) => p.id === id)?.nick

const columns = computed(() =>
  props.teams.map((team) => {
    const words = props.words.filter((w) => w.teamId === team.id).sort((a, b) => rank(a.tone) - rank(b.tone))
    const total = words.filter((w) => painted(w.tone)).reduce((sum, w) => sum + w.points, 0)
    return { team, words, total }
  }),
)
</script>

<template>
  <div class="reveal">
    <ul class="legend">
      <li class="unique"><Sparkles :size="16" />Только у одной команды</li>
      <li class="shared"><Users :size="16" />Синонимы и частичные совпадения</li>
      <li class="zero"><Ban :size="16" />Без очков</li>
    </ul>
    <div class="reveal-grid">
      <section v-for="({ team, words, total }, i) in columns" :key="team.id" class="card team-column" :style="{ '--i': i }">
        <header>
          <div class="mini-avatars">
            <Avatar v-for="id in team.memberIds?.slice(0, 3)" :id="id" :key="id" :letter="nickOf(id)" size="small" />
          </div>
          <h3>{{ team.name }}</h3>
          <span :key="total" class="total">+{{ total }}</span>
        </header>
        <TransitionGroup name="sink" tag="ul">
          <li v-for="word in words" :key="word.id" class="word" :class="painted(word.tone) ? word.tone : ''">
            <component :is="icons[word.tone]" v-if="painted(word.tone)" :size="18" class="word-icon" />
            <span class="word-text">{{ word.text }}</span>
            <b v-if="painted(word.tone)" class="word-points">{{ word.points }}</b>
          </li>
          <li v-if="!words.length" key="empty" class="muted">Нет слов</li>
        </TransitionGroup>
        <p v-if="showGains" class="column-score">Всего за этап: <b>{{ scores?.[team.id] ?? 0 }}</b></p>
      </section>
    </div>
  </div>
</template>
