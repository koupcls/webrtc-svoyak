<script setup lang="ts">
import { computed } from 'vue'
import { answerRows, type ScoredWord } from '@/game/stages/associations/words'
import { useWordReveal } from '../composables/reveal'
import Avatar from './Avatar.vue'
import WordList, { type WordRow } from './WordList.vue'

const props = defineProps<{
  teams: { id: string; name: string; memberIds: string[] }[]
  words: ScoredWord[]
  base: number
  /** Big company: one shared list on the screen, own list on a phone. */
  common?: boolean
  ownTeamId?: string
  scores?: Record<string, number>
  showGains?: boolean
}>()

const reveal = useWordReveal(() => props.words)

const noteOf = (w: ScoredWord) => (w.rejected ? 'не засчитано' : w.everyone && w.points === 0 ? 'дали все' : '')

const columns = computed(() =>
  props.teams
    .filter((team) => !props.common || team.id === props.ownTeamId)
    .map((team) => {
      const own = props.words.filter((w) => w.teamId === team.id)
      const rows: WordRow[] = own.map((w) => ({ ...w, note: noteOf(w) }))
      return { team, rows, total: own.reduce((sum, w) => sum + w.points, 0) }
    }),
)

const shared = computed<WordRow[]>(() =>
  answerRows(props.words).map((row) => ({
    ...row,
    cluster: row.id,
    note: row.teamIds.length > 1 ? `×${row.teamIds.length}` : '',
    answeredBy: row.teamIds.flatMap((id) => {
      const team = props.teams.find((t) => t.id === id)
      return team ? [{ id: team.memberIds[0]!, name: team.name }] : []
    }),
  })),
)

const ranking = computed(() =>
  props.teams
    .map((team) => ({ team, total: props.words.filter((w) => w.teamId === team.id).reduce((sum, w) => sum + w.points, 0) }))
    .sort((a, b) => b.total - a.total),
)
</script>

<template>
  <div class="reveal">
    <template v-if="common && !ownTeamId">
      <WordList :rows="shared" :reveal="reveal" :base="base" grid />
      <section v-if="reveal.done.value" class="category-result">
        <h2>Очки за категорию</h2>
        <TransitionGroup name="list" tag="ol" class="standings compact">
          <li v-for="({ team, total }, i) in ranking" :key="team.id">
            <span class="place">{{ i + 1 }}</span>
            <Avatar :id="team.memberIds[0]!" :letter="team.name" size="small" />
            <span class="who">{{ team.name }}</span>
            <strong class="score">+{{ total }}</strong>
          </li>
        </TransitionGroup>
      </section>
    </template>

    <div v-else class="reveal-grid">
      <section v-for="({ team, rows, total }, i) in columns" :key="team.id" class="card team-column" :style="{ '--i': i }">
        <header>
          <div class="mini-avatars">
            <Avatar v-for="id in team.memberIds.slice(0, 3)" :id="id" :key="id" :letter="team.name" size="small" />
          </div>
          <h3>{{ team.name }}</h3>
          <span v-if="reveal.done.value" class="total">+{{ total }}</span>
        </header>
        <WordList :rows="rows" :reveal="reveal" :base="base" />
        <p v-if="showGains" class="column-score">Всего за этап: <b>{{ scores?.[team.id] ?? 0 }}</b></p>
      </section>
    </div>
  </div>
</template>
