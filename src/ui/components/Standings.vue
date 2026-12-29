<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { Standing } from '@/game/domain/scoring'
import Avatar from './Avatar.vue'

const props = withDefaults(
  defineProps<{
    rows: Standing[]
    variant?: 'podium' | 'compact'
    neutral?: boolean
  }>(),
  {
    variant: 'podium',
    neutral: false,
  }
)

// Считаем, что игра началась (не стартовые нули), если хотя бы у одного игрока счёт != 0
const hasActiveScores = computed(
  () => !props.neutral && props.rows.some((r) => r.score !== 0)
)

const phase = ref<'podium' | 'chart'>('podium')
let phaseTimer: number | undefined

onMounted(() => {
  // В компактном режиме или на старте (когда у всех 0) пьедестал не нужен
  if (props.variant === 'compact' || !hasActiveScores.value || props.rows.length <= 1) {
    phase.value = 'chart'
    return
  }
  phaseTimer = window.setTimeout(() => {
    phase.value = 'chart'
  }, 1900)
})

onUnmounted(() => {
  clearTimeout(phaseTimer)
})

const displayedRows = computed(() => {
  if (props.variant === 'podium' && phase.value === 'podium' && hasActiveScores.value) {
    const top = props.rows.slice(0, 3)
    const order = [1, 0, 2] // 2-й слева, 1-й по центру, 3-й справа
    return order.map((idx) => top[idx]).filter((r): r is Standing => Boolean(r))
  }
  return props.rows
})

const scoreBounds = computed(() => {
  if (!props.rows.length) return { min: 0, max: 1 }
  const scores = props.rows.map((r) => r.score)
  const min = Math.min(0, ...scores)
  const max = Math.max(1, ...scores)
  return { min, max }
})

function barHeight(score: number): string {
  if (!hasActiveScores.value) return '64px'

  const { min, max } = scoreBounds.value
  const range = Math.max(1, max - min)
  const ratio = Math.max(0, (score - min) / range)
  const MIN_PX = 48
  const MAX_PX = 210
  return `${Math.round(MIN_PX + ratio * (MAX_PX - MIN_PX))}px`
}

function rankClass(place: number, score: number): string {
  // Пока у всех 0 баллов или у конкретного игрока <= 0 при наличии лидеров — не красим в медали
  if (!hasActiveScores.value || score <= 0) return 'regular'
  if (place === 1) return 'gold'
  if (place === 2) return 'silver'
  if (place === 3) return 'bronze'
  return 'regular'
}

function entryDelay(place: number): string {
  if (phase.value === 'podium' && hasActiveScores.value) {
    if (place === 1) return '0ms'
    if (place === 2) return '400ms'
    if (place === 3) return '800ms'
  }
  return `${Math.min(Math.max(0, place - 4) * 70, 500)}ms`
}
</script>

<template>
  <!-- Вариант 1: Вертикальный пьедестал / гистограмма (для экрана и итогов) -->
  <div v-if="variant === 'podium'" class="standings-viewport">
    <TransitionGroup name="podium-move" tag="ol" class="standings-bars">
      <li
        v-for="row in displayedRows"
        :key="row.participantId"
        class="bar-col"
        :class="rankClass(row.place, row.score)"
        :style="{ '--delay': entryDelay(row.place) }"
      >
        <div class="bar-head">
          <Avatar :id="row.participantId" :letter="row.nick" size="small" />
          <span class="bar-nick" :title="row.nick">{{ row.nick }}</span>
        </div>

        <div class="bar-pillar" :style="{ height: barHeight(row.score) }">
          <span class="bar-score">{{ row.score }}</span>
        </div>
      </li>
    </TransitionGroup>
  </div>

  <!-- Вариант 2: Горизонтальный список (для бокового меню на телефонах) -->
  <TransitionGroup v-else name="list" tag="ol" class="standings-compact">
    <li
      v-for="row in displayedRows"
      :key="row.participantId"
      class="compact-row"
      :class="rankClass(row.place, row.score)"
    >
      <span v-if="hasActiveScores" class="compact-place">{{ row.place }}</span>
      <Avatar :id="row.participantId" :letter="row.nick" size="small" />
      <span class="compact-nick grow" :title="row.nick">{{ row.nick }}</span>
      <strong class="compact-score">{{ row.score }}</strong>
    </li>
  </TransitionGroup>
</template>
