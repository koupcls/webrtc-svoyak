<script setup lang="ts">
import { Ban, Link2, Repeat2, Sparkles } from '@lucide/vue'
import { computed } from 'vue'
import type { WordTone } from '@/game/stages/associations/words'
import { groupColor, synonymPhrase, type Reveal } from '../composables/reveal'
import Avatar from './Avatar.vue'
import RollingNumber from './RollingNumber.vue'

export interface WordRow {
  id: string
  text: string
  tone: WordTone
  points: number
  cluster: string
  groupNo: number | null
  note?: string
  /** Who gave the answer; only for the shared list. */
  answeredBy?: { id: string; name: string }[]
}

const props = defineProps<{ rows: WordRow[]; reveal: Reveal; base: number; grid?: boolean }>()
const icons = { zero: Ban, synonym: Link2, repeat: Repeat2, unique: Sparkles }

const items = computed(() => {
  const { rank, joined, painted } = props.reveal
  const firstOf = (row: WordRow) => props.rows.findIndex((r) => r.cluster === row.cluster)
  const sorted = props.rows
    .map((row, i) => ({ row, depth: rank(row), anchor: joined.value && row.tone === 'synonym' ? firstOf(row) : i, i }))
    .sort((a, b) => a.depth - b.depth || a.anchor - b.anchor || a.i - b.i)
    .map((x) => x.row)
  return sorted.map((row, i) => {
    const synonym = row.tone === 'synonym' && painted(row)
    const above = synonym && joined.value && sorted[i - 1]?.cluster === row.cluster
    const below = synonym && joined.value && sorted[i + 1]?.cluster === row.cluster
    return { row, on: painted(row), spot: props.reveal.spotlight.value === row.cluster, above, below, caption: synonym && joined.value && !above ? synonymPhrase(row.groupNo ?? 0) : '' }
  })
})
</script>

<template>
  <TransitionGroup name="sink" tag="ul" class="word-list" :class="{ grid }">
    <li v-for="{ row, on, spot, above, below, caption } in items" :key="row.id" class="word"
      :class="[on ? row.tone : '', { above, below, spot }]" :style="{ '--gc': groupColor(row.groupNo) }">
      <small v-if="caption" class="word-caption">{{ caption }}</small>
      <div class="word-line">
        <component :is="icons[row.tone]" v-if="on" :size="18" class="word-icon" />
        <span class="word-text">{{ row.text }}</span>
        <span v-if="row.answeredBy" class="mini-avatars"><Avatar v-for="o in row.answeredBy.slice(0, 6)" :id="o.id" :key="o.id" :letter="o.name" size="small" /></span>
        <small v-if="on && row.note" class="word-note">{{ row.note }}</small>
        <RollingNumber class="word-points" :value="on ? row.points : base" />
      </div>
    </li>
    <li v-if="!rows.length" key="empty" class="muted">Нет слов</li>
  </TransitionGroup>
</template>
