<script setup lang="ts">
import { Crown } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import type { Award, Standing } from '@/game/domain/scoring'
import { useProgress } from '../composables/countUp'
import { play } from '../composables/sound'
import Avatar from './Avatar.vue'
import Confetti from './Confetti.vue'

const props = withDefaults(
  defineProps<{ rows: Standing[]; awards?: Award[] | null; variant?: 'race' | 'finale' | 'compact' }>(),
  { variant: 'race', awards: null },
)

const progress = useProgress(props.variant === 'compact' ? 0 : 1200, props.variant === 'compact' ? 1 : 1400)
/** Rows start in the old order and overtake each other once points are counted. */
const reordered = ref(props.variant !== 'race')
const award = (id: string) => props.awards?.find((a) => a.participantId === id)?.points ?? 0

onMounted(() => {
  if (props.variant === 'race') setTimeout(() => {
    reordered.value = true
    play('pop')
  }, 2800)
})

const shown = computed(() => {
  const rows = props.rows.map((row) => {
    const gain = award(row.participantId)
    return { ...row, gain, now: Math.round(row.score - gain * (1 - progress.value)) }
  })
  return reordered.value ? rows : rows.sort((a, b) => b.score - b.gain - (a.score - a.gain))
})
const top = computed(() => Math.max(1, ...props.rows.map((r) => Math.max(r.score, r.score - award(r.participantId)))))
const podium = computed(() => [props.rows[1], props.rows[0], props.rows[2]].filter((r): r is Standing => Boolean(r)))
</script>

<template>
  <div v-if="variant === 'finale'" class="finale">
    <Confetti />
    <ol class="podium">
      <li v-for="row in podium" :key="row.participantId" class="step" :class="`place-${Math.min(row.place, 3)}`">
        <Crown v-if="row.place === 1" class="crown" :size="40" />
        <Avatar :id="row.participantId" :letter="row.nick" />
        <b>{{ row.nick }}</b>
        <div class="block"><strong>{{ row.score }}</strong><span>{{ row.place }} место</span></div>
      </li>
    </ol>
    <Standings v-if="rows.length > 3" :rows="rows.slice(3)" variant="compact" />
  </div>

  <TransitionGroup v-else name="race" tag="ol" class="standings" :class="variant">
    <li v-for="(row, i) in shown" :key="row.participantId" :style="{ '--i': i, '--share': Math.max(0, row.now) / top }">
      <span class="place">{{ reordered ? row.place : '' }}</span>
      <Avatar :id="row.participantId" :letter="row.nick" size="small" />
      <span class="who">{{ row.nick }}</span>
      <span v-if="row.gain" class="gain" :class="{ minus: row.gain < 0 }">{{ row.gain > 0 ? '+' : '' }}{{ row.gain }}</span>
      <strong class="score">{{ row.now }}</strong>
    </li>
  </TransitionGroup>
</template>
